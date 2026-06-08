import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createPublicClient,
  getAddress,
  http,
  parseAbiItem,
  type PublicClient,
} from 'viem';
import {
  ChainConfig,
  SUPPORTED_CHAINS,
  getChainConfig,
} from './chains.config';

export const TRANSFER_EVENT = parseAbiItem(
  'event Transfer(address indexed from, address indexed to, uint256 value)',
);

export interface TransferLog {
  txHash: `0x${string}`;
  from: `0x${string}`;
  to: `0x${string}`;
  value: bigint;
  blockNumber: bigint;
}

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);
  private readonly clients = new Map<number, PublicClient>();

  constructor(private readonly config: ConfigService) {}

  getSupportedChains() {
    return SUPPORTED_CHAINS.map((c) => ({
      chainId: c.chainId,
      name: c.name,
      usdc: c.usdc,
      usdcDecimals: c.usdcDecimals,
    }));
  }

  getConfig(chainId: number): ChainConfig {
    const cfg = getChainConfig(chainId);
    if (!cfg) throw new Error(`unsupported chain: ${chainId}`);
    return cfg;
  }

  private getClient(chainId: number): PublicClient {
    const cached = this.clients.get(chainId);
    if (cached) return cached;

    const cfg = this.getConfig(chainId);
    const rpcUrl = this.config.get<string>(cfg.rpcEnv) ?? cfg.defaultRpc;
    const client = createPublicClient({
      chain: cfg.chain,
      transport: http(rpcUrl),
    }) as PublicClient;
    this.clients.set(chainId, client);
    return client;
  }

  async getBlockNumber(chainId: number): Promise<bigint> {
    return this.getClient(chainId).getBlockNumber();
  }

  /**
   * Fetch USDC Transfer events sent to `toAddress` within a block window.
   * This is the primary signal the payment verifier matches against.
   */
  async getUsdcTransfersTo(
    chainId: number,
    toAddress: string,
    fromBlock: bigint,
    toBlock: bigint,
  ): Promise<TransferLog[]> {
    const cfg = this.getConfig(chainId);
    const client = this.getClient(chainId);

    const logs = await client.getLogs({
      address: cfg.usdc,
      event: TRANSFER_EVENT,
      args: { to: getAddress(toAddress) },
      fromBlock,
      toBlock,
    });

    return logs
      .filter((l) => l.transactionHash && l.blockNumber != null && l.args.from && l.args.to)
      .map((l) => ({
        txHash: l.transactionHash!,
        from: l.args.from!,
        to: l.args.to!,
        value: l.args.value ?? 0n,
        blockNumber: l.blockNumber!,
      }));
  }

  /**
   * Verify a specific transaction hash carries a USDC transfer of `expected`
   * amount to `toAddress`. Used when a fan submits their tx hash directly.
   */
  async findUsdcTransferInTx(
    chainId: number,
    txHash: `0x${string}`,
    toAddress: string,
    expectedValue: bigint,
  ): Promise<TransferLog | null> {
    const cfg = this.getConfig(chainId);
    const client = this.getClient(chainId);

    const receipt = await client.getTransactionReceipt({ hash: txHash });
    if (receipt.status !== 'success') return null;

    const to = getAddress(toAddress);
    const token = getAddress(cfg.usdc);

    for (const log of receipt.logs) {
      if (getAddress(log.address) !== token) continue;
      // Transfer topic + indexed from/to.
      if (log.topics[0] !== TRANSFER_EVENT_TOPIC) continue;
      if (!log.topics[1] || !log.topics[2]) continue;
      const logTo = getAddress(`0x${log.topics[2].slice(26)}`);
      if (logTo !== to) continue;
      const value = BigInt(log.data);
      if (value !== expectedValue) continue;
      return {
        txHash,
        from: getAddress(`0x${log.topics[1].slice(26)}`),
        to: logTo,
        value,
        blockNumber: receipt.blockNumber,
      };
    }
    return null;
  }

  async getConfirmations(chainId: number, blockNumber: bigint): Promise<number> {
    const current = await this.getBlockNumber(chainId);
    if (current < blockNumber) return 0;
    return Number(current - blockNumber) + 1;
  }
}

// keccak256("Transfer(address,address,uint256)")
const TRANSFER_EVENT_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
