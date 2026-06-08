export interface AppConfig {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
}

/**
 * Loads non-secret app config. Secrets (JWT, DB URL, RPC URLs) are read
 * directly from ConfigService where needed.
 */
export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '4000', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api',
  payment: {
    confirmations: parseInt(process.env.PAYMENT_CONFIRMATIONS ?? '6', 10),
    expiryMinutes: parseInt(process.env.PAYMENT_EXPIRY_MINUTES ?? '30', 10),
    scanBlockRange: BigInt(process.env.PAYMENT_SCAN_BLOCK_RANGE ?? '2000'),
    pollerEnabled: (process.env.PAYMENT_POLLER_ENABLED ?? 'true') === 'true',
  },
});
