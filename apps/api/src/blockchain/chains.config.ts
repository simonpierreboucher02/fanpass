import {
  arbitrum,
  base,
  mainnet,
  optimism,
  polygon,
  type Chain,
} from 'viem/chains';

export interface ChainConfig {
  chainId: number;
  name: string;
  chain: Chain;
  /** Env var that overrides the default RPC URL. */
  rpcEnv: string;
  defaultRpc: string;
  /** Canonical (native) USDC token contract on this chain. */
  usdc: `0x${string}`;
  usdcDecimals: number;
}

// USDC has 6 decimals on every supported network.
const USDC_DECIMALS = 6;

export const SUPPORTED_CHAINS: ChainConfig[] = [
  {
    chainId: base.id, // 8453 — primary network
    name: 'Base',
    chain: base,
    rpcEnv: 'RPC_URL_BASE',
    defaultRpc: 'https://mainnet.base.org',
    usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    usdcDecimals: USDC_DECIMALS,
  },
  {
    chainId: polygon.id, // 137
    name: 'Polygon',
    chain: polygon,
    rpcEnv: 'RPC_URL_POLYGON',
    defaultRpc: 'https://polygon-rpc.com',
    usdc: '0x3c499c542cEF5E3811e1192ce70d8cc03d5c3359',
    usdcDecimals: USDC_DECIMALS,
  },
  {
    chainId: mainnet.id, // 1
    name: 'Ethereum',
    chain: mainnet,
    rpcEnv: 'RPC_URL_ETHEREUM',
    defaultRpc: 'https://eth.llamarpc.com',
    usdc: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    usdcDecimals: USDC_DECIMALS,
  },
  {
    chainId: arbitrum.id, // 42161
    name: 'Arbitrum',
    chain: arbitrum,
    rpcEnv: 'RPC_URL_ARBITRUM',
    defaultRpc: 'https://arb1.arbitrum.io/rpc',
    usdc: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
    usdcDecimals: USDC_DECIMALS,
  },
  {
    chainId: optimism.id, // 10
    name: 'Optimism',
    chain: optimism,
    rpcEnv: 'RPC_URL_OPTIMISM',
    defaultRpc: 'https://mainnet.optimism.io',
    usdc: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',
    usdcDecimals: USDC_DECIMALS,
  },
];

export function getChainConfig(chainId: number): ChainConfig | undefined {
  return SUPPORTED_CHAINS.find((c) => c.chainId === chainId);
}
