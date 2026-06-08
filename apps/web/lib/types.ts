export interface AuthUser {
  id: string;
  username: string;
  role: 'fan' | 'creator' | 'admin';
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface Tier {
  id: string;
  name: string;
  description: string | null;
  monthlyPriceUsdc: number;
  benefits: string[];
  isActive: boolean;
}

export interface PublicPost {
  id: string;
  title: string;
  type: string;
  visibility: 'public' | 'subscriber' | 'tier';
  content: string | null;
  mediaUrl: string | null;
  locked?: boolean;
  createdAt: string;
  tierId?: string | null;
}

export interface CreatorProfile {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  bannerUrl: string | null;
  socialLinks: Record<string, string> | null;
  walletAddress: string | null;
  subscriberCount: number;
  tiers: Tier[];
  posts: PublicPost[];
}

export interface Chain {
  chainId: number;
  name: string;
  usdc: string;
  usdcDecimals: number;
}

export interface PaymentRequest {
  paymentId: string;
  chainId: number;
  chainName: string;
  tokenAddress: string;
  tokenDecimals: number;
  payToAddress: string;
  amountUsdc: number;
  amountBaseUnits: string;
  status: string;
  expiresAt: string;
}

export interface PaymentView {
  id: string;
  tierId: string;
  creatorId: string;
  chainId: number;
  payToAddress: string;
  amountUsdc: number;
  status: 'pending' | 'detected' | 'confirmed' | 'expired' | 'failed';
  txHash: string | null;
  confirmations: number;
  expiresAt: string;
  confirmedAt: string | null;
  createdAt: string;
}

export interface Subscription {
  id: string;
  active: boolean;
  startsAt: string;
  expiresAt: string;
  tier: Tier;
  creator: { id: string; bio: string | null };
}
