import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { and, eq, inArray, lt, ne } from 'drizzle-orm';
import { DRIZZLE, Database } from '../db/drizzle.module';
import { Payment, payments } from '../db/schema';
import { BlockchainService } from '../blockchain/blockchain.service';
import { PaymentsService } from './payments.service';

/**
 * Polls each supported chain for USDC transfers to creator wallets and matches
 * them to pending payment requests. Also advances confirmations on detected
 * payments and expires stale requests.
 */
@Injectable()
export class PaymentsVerifier implements OnModuleInit {
  private readonly logger = new Logger(PaymentsVerifier.name);
  private running = false;
  private enabled = true;

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly config: ConfigService,
    private readonly blockchain: BlockchainService,
    private readonly payments: PaymentsService,
  ) {}

  onModuleInit() {
    this.enabled = this.config.get<boolean>('payment.pollerEnabled', true);
    if (!this.enabled) {
      this.logger.warn('Payment poller is disabled (PAYMENT_POLLER_ENABLED=false)');
    }
  }

  @Cron(CronExpression.EVERY_30_SECONDS)
  async poll() {
    if (!this.enabled || this.running) return;
    this.running = true;
    try {
      await this.expireStale();
      await this.matchPendingTransfers();
      await this.advanceConfirmations();
    } catch (err) {
      this.logger.error('Poll cycle failed', err as Error);
    } finally {
      this.running = false;
    }
  }

  private async expireStale() {
    const expired = await this.db
      .update(payments)
      .set({ status: 'expired', updatedAt: new Date() })
      .where(and(eq(payments.status, 'pending'), lt(payments.expiresAt, new Date())))
      .returning({ id: payments.id });
    if (expired.length) {
      this.logger.debug(`Expired ${expired.length} stale payment request(s)`);
    }
  }

  private async matchPendingTransfers() {
    const pending = await this.db.query.payments.findMany({
      where: eq(payments.status, 'pending'),
    });
    if (pending.length === 0) return;

    // Group pending requests by (chainId, payToAddress) to batch log queries.
    const groups = new Map<string, Payment[]>();
    for (const p of pending) {
      const key = `${p.chainId}:${p.payToAddress.toLowerCase()}`;
      const arr = groups.get(key) ?? [];
      arr.push(p);
      groups.set(key, arr);
    }

    const range = this.config.get<bigint>('payment.scanBlockRange', 2000n);

    for (const [, group] of groups) {
      const { chainId, payToAddress } = group[0];
      try {
        const current = await this.blockchain.getBlockNumber(chainId);
        const fromBlock = current > range ? current - range : 0n;
        const logs = await this.blockchain.getUsdcTransfersTo(
          chainId,
          payToAddress,
          fromBlock,
          current,
        );
        if (logs.length === 0) continue;

        // Seed already-consumed tx hashes so we never double-credit one tx.
        const used = await this.usedTxHashes(logs.map((l) => l.txHash));

        // Oldest requests first; match each to the first unused log of equal value.
        const ordered = [...group].sort(
          (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
        );
        for (const payment of ordered) {
          const expected = this.payments.toBaseUnits(payment.amountUsdc);
          const log = logs.find(
            (l) => l.value === expected && !used.has(l.txHash.toLowerCase()),
          );
          if (!log) continue;
          used.add(log.txHash.toLowerCase());
          try {
            await this.payments.recordTransfer(payment, {
              txHash: log.txHash,
              from: log.from,
              blockNumber: log.blockNumber,
            });
            this.logger.log(
              `Matched tx ${log.txHash} to payment ${payment.id} on chain ${chainId}`,
            );
          } catch (err) {
            this.logger.warn(
              `Failed to record transfer for payment ${payment.id}: ${(err as Error).message}`,
            );
          }
        }
      } catch (err) {
        this.logger.error(
          `Scan failed for chain ${chainId} / ${payToAddress}`,
          err as Error,
        );
      }
    }
  }

  private async advanceConfirmations() {
    const detected = await this.db.query.payments.findMany({
      where: eq(payments.status, 'detected'),
    });
    for (const payment of detected) {
      try {
        await this.payments.checkConfirmations(payment);
      } catch (err) {
        this.logger.warn(
          `Confirmation check failed for ${payment.id}: ${(err as Error).message}`,
        );
      }
    }
  }

  private async usedTxHashes(hashes: string[]): Promise<Set<string>> {
    if (hashes.length === 0) return new Set();
    const rows = await this.db.query.payments.findMany({
      where: and(
        inArray(payments.txHash, hashes),
        ne(payments.status, 'failed'),
      ),
      columns: { txHash: true },
    });
    return new Set(
      rows.filter((r) => r.txHash).map((r) => r.txHash!.toLowerCase()),
    );
  }
}
