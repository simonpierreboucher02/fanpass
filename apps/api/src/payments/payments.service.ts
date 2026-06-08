import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq } from 'drizzle-orm';
import { getAddress, parseUnits } from 'viem';
import { DRIZZLE, Database } from '../db/drizzle.module';
import { Payment, creators, membershipTiers, payments } from '../db/schema';
import { BlockchainService } from '../blockchain/blockchain.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CreatePaymentRequestDto } from './dto/payments.dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly config: ConfigService,
    private readonly blockchain: BlockchainService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  /** Step 2 of the flow: build a payment request for a chosen tier + chain. */
  async createRequest(userId: string, dto: CreatePaymentRequestDto) {
    const tier = await this.db.query.membershipTiers.findFirst({
      where: eq(membershipTiers.id, dto.tierId),
    });
    if (!tier || !tier.isActive) throw new NotFoundException('tier not available');

    const creator = await this.db.query.creators.findFirst({
      where: eq(creators.id, tier.creatorId),
    });
    if (!creator) throw new NotFoundException('creator not found');
    if (!creator.walletAddress) {
      throw new BadRequestException('creator has not set a payout wallet');
    }

    const chain = this.blockchain.getConfig(dto.chainId); // throws if unsupported

    const expiryMinutes = this.config.get<number>('payment.expiryMinutes', 30);
    const expiresAt = new Date(Date.now() + expiryMinutes * 60_000);

    const [payment] = await this.db
      .insert(payments)
      .values({
        userId,
        creatorId: creator.id,
        tierId: tier.id,
        chainId: chain.chainId,
        tokenAddress: getAddress(chain.usdc),
        payToAddress: getAddress(creator.walletAddress),
        amountUsdc: Number(tier.monthlyPriceUsdc).toFixed(6),
        status: 'pending',
        expiresAt,
      })
      .returning();

    return this.toRequest(payment, chain.name, chain.usdcDecimals);
  }

  /** Step 3 alternative: fan submits the tx hash for immediate verification. */
  async submitTx(userId: string, paymentId: string, txHash: string) {
    const payment = await this.ownedPayment(userId, paymentId);
    if (payment.status === 'confirmed') return this.toView(payment);
    if (payment.status === 'expired' || payment.expiresAt < new Date()) {
      throw new BadRequestException('payment request has expired');
    }

    const expectedValue = this.toBaseUnits(payment.amountUsdc);
    const transfer = await this.blockchain.findUsdcTransferInTx(
      payment.chainId,
      txHash as `0x${string}`,
      payment.payToAddress,
      expectedValue,
    );
    if (!transfer) {
      throw new BadRequestException(
        'no matching USDC transfer found in that transaction',
      );
    }

    return this.recordTransfer(payment, {
      txHash: transfer.txHash,
      from: transfer.from,
      blockNumber: transfer.blockNumber,
    });
  }

  /**
   * Attach an on-chain transfer to a payment and advance its status. Shared by
   * direct submission and the background poller. Enforces tx-hash uniqueness
   * (replay protection) via the DB constraint.
   */
  async recordTransfer(
    payment: Payment,
    transfer: { txHash: string; from: string; blockNumber: bigint },
  ) {
    try {
      const [updated] = await this.db
        .update(payments)
        .set({
          txHash: transfer.txHash,
          fromAddress: getAddress(transfer.from),
          blockNumber: transfer.blockNumber.toString(),
          status: 'detected',
          updatedAt: new Date(),
        })
        .where(and(eq(payments.id, payment.id), eq(payments.status, 'pending')))
        .returning();
      if (!updated) return this.toView(payment);
      return this.checkConfirmations(updated);
    } catch (err: unknown) {
      // Unique violation => this tx already backs another payment.
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException('transaction already used for a payment');
      }
      throw err;
    }
  }

  /** Re-check confirmations for a detected payment; confirm + activate when final. */
  async checkConfirmations(payment: Payment) {
    if (payment.status !== 'detected' || !payment.blockNumber) {
      return this.toView(payment);
    }
    const required = this.config.get<number>('payment.confirmations', 6);
    const confirmations = await this.blockchain.getConfirmations(
      payment.chainId,
      BigInt(payment.blockNumber),
    );

    if (confirmations < required) {
      const [updated] = await this.db
        .update(payments)
        .set({ confirmations, updatedAt: new Date() })
        .where(eq(payments.id, payment.id))
        .returning();
      return this.toView(updated);
    }

    // Finalize inside a transaction: mark confirmed + activate subscription.
    const [confirmed] = await this.db
      .update(payments)
      .set({
        status: 'confirmed',
        confirmations,
        confirmedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(payments.id, payment.id), eq(payments.status, 'detected')))
      .returning();

    if (confirmed) {
      await this.subscriptions.activateFromPayment(confirmed);
      this.logger.log(
        `Payment ${confirmed.id} confirmed (${confirmations} confs) — subscription activated`,
      );
      return this.toView(confirmed);
    }
    return this.toView(payment);
  }

  async getStatus(userId: string, paymentId: string) {
    const payment = await this.ownedPayment(userId, paymentId);
    // Opportunistically advance confirmations on read.
    if (payment.status === 'detected') {
      return this.checkConfirmations(payment);
    }
    return this.toView(payment);
  }

  async listMine(userId: string) {
    const rows = await this.db.query.payments.findMany({
      where: eq(payments.userId, userId),
      orderBy: (p, { desc }) => desc(p.createdAt),
    });
    return rows.map((p) => this.toView(p));
  }

  // ── helpers ───────────────────────────────────────────────────────

  toBaseUnits(amountUsdc: string): bigint {
    return parseUnits(amountUsdc, 6);
  }

  private async ownedPayment(userId: string, paymentId: string) {
    const payment = await this.db.query.payments.findFirst({
      where: eq(payments.id, paymentId),
    });
    if (!payment) throw new NotFoundException('payment not found');
    if (payment.userId !== userId) throw new ForbiddenException('not your payment');
    return payment;
  }

  private toRequest(payment: Payment, chainName: string, decimals: number) {
    return {
      paymentId: payment.id,
      chainId: payment.chainId,
      chainName,
      tokenAddress: payment.tokenAddress,
      tokenDecimals: decimals,
      payToAddress: payment.payToAddress,
      amountUsdc: Number(payment.amountUsdc),
      amountBaseUnits: this.toBaseUnits(payment.amountUsdc).toString(),
      status: payment.status,
      expiresAt: payment.expiresAt,
    };
  }

  private toView(payment: Payment) {
    return {
      id: payment.id,
      tierId: payment.tierId,
      creatorId: payment.creatorId,
      chainId: payment.chainId,
      tokenAddress: payment.tokenAddress,
      payToAddress: payment.payToAddress,
      amountUsdc: Number(payment.amountUsdc),
      status: payment.status,
      txHash: payment.txHash,
      confirmations: payment.confirmations,
      expiresAt: payment.expiresAt,
      confirmedAt: payment.confirmedAt,
      createdAt: payment.createdAt,
    };
  }

  private isUniqueViolation(err: unknown): boolean {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === '23505'
    );
  }
}
