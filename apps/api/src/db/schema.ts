import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// ── Enums ───────────────────────────────────────────────────────────

export const userRole = pgEnum('user_role', ['fan', 'creator', 'admin']);

export const postVisibility = pgEnum('post_visibility', [
  'public',
  'subscriber',
  'tier',
]);

export const postType = pgEnum('post_type', [
  'text',
  'markdown',
  'image',
  'video',
  'pdf',
  'audio',
  'download',
]);

export const paymentStatus = pgEnum('payment_status', [
  'pending', // request created, awaiting on-chain payment
  'detected', // matching tx found, awaiting confirmations
  'confirmed', // tx finalized, subscription activated
  'expired', // request expired before payment
  'failed', // verification failed (wrong amount/token/etc.)
]);

// ── Users ───────────────────────────────────────────────────────────

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: varchar('username', { length: 32 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').notNull().default('fan'),
    email: varchar('email', { length: 255 }),
    displayName: varchar('display_name', { length: 80 }),
    avatarUrl: text('avatar_url'),
    walletAddress: varchar('wallet_address', { length: 42 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('users_username_unique').on(t.username)],
);

// ── Refresh tokens (hashed, rotating) ───────────────────────────────

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('refresh_tokens_user_idx').on(t.userId)],
);

// ── Password reset tokens (no email needed for MVP) ─────────────────

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('password_reset_user_idx').on(t.userId)],
);

// ── Creators ────────────────────────────────────────────────────────

export const creators = pgTable(
  'creators',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bio: text('bio'),
    bannerUrl: text('banner_url'),
    // Wallet that receives subscription payments. Required to publish tiers.
    walletAddress: varchar('wallet_address', { length: 42 }),
    socialLinks: text('social_links'), // JSON string: { twitter, website, ... }
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('creators_user_unique').on(t.userId)],
);

// ── Membership tiers ────────────────────────────────────────────────

export const membershipTiers = pgTable(
  'membership_tiers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    description: text('description'),
    // USDC has 6 decimals on-chain; we store a human-readable monthly price.
    monthlyPriceUsdc: numeric('monthly_price_usdc', { precision: 18, scale: 6 }).notNull(),
    benefits: text('benefits'), // JSON string array of benefit lines
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('tiers_creator_idx').on(t.creatorId)],
);

// ── Posts ───────────────────────────────────────────────────────────

export const posts = pgTable(
  'posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    // Only set when visibility = 'tier'.
    tierId: uuid('tier_id').references(() => membershipTiers.id, {
      onDelete: 'set null',
    }),
    title: varchar('title', { length: 200 }).notNull(),
    content: text('content'),
    type: postType('type').notNull().default('markdown'),
    visibility: postVisibility('visibility').notNull().default('public'),
    mediaUrl: text('media_url'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('posts_creator_idx').on(t.creatorId)],
);

// ── Payments (payment request + on-chain verification record) ───────

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    tierId: uuid('tier_id')
      .notNull()
      .references(() => membershipTiers.id, { onDelete: 'cascade' }),
    // Expected payment parameters (the "request").
    chainId: integer('chain_id').notNull(),
    tokenAddress: varchar('token_address', { length: 42 }).notNull(),
    payToAddress: varchar('pay_to_address', { length: 42 }).notNull(),
    amountUsdc: numeric('amount_usdc', { precision: 18, scale: 6 }).notNull(),
    status: paymentStatus('status').notNull().default('pending'),
    // Filled in once a matching transfer is found on-chain.
    txHash: varchar('tx_hash', { length: 66 }),
    fromAddress: varchar('from_address', { length: 42 }),
    confirmations: integer('confirmations').notNull().default(0),
    blockNumber: numeric('block_number', { precision: 78, scale: 0 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Replay protection: a given tx hash can only ever back one payment.
    unique('payments_tx_hash_unique').on(t.txHash),
    index('payments_status_idx').on(t.status),
    index('payments_user_idx').on(t.userId),
    index('payments_scan_idx').on(t.chainId, t.payToAddress, t.status),
  ],
);

// ── Subscriptions ───────────────────────────────────────────────────

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tierId: uuid('tier_id')
      .notNull()
      .references(() => membershipTiers.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    // The payment that activated (or last renewed) this subscription.
    paymentId: uuid('payment_id').references(() => payments.id, {
      onDelete: 'set null',
    }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('subscriptions_user_idx').on(t.userId),
    index('subscriptions_creator_idx').on(t.creatorId),
    unique('subscriptions_user_tier_unique').on(t.userId, t.tierId),
  ],
);

// ── Relations ───────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ one, many }) => ({
  creator: one(creators, { fields: [users.id], references: [creators.userId] }),
  subscriptions: many(subscriptions),
  payments: many(payments),
}));

export const creatorsRelations = relations(creators, ({ one, many }) => ({
  user: one(users, { fields: [creators.userId], references: [users.id] }),
  tiers: many(membershipTiers),
  posts: many(posts),
}));

export const tiersRelations = relations(membershipTiers, ({ one, many }) => ({
  creator: one(creators, {
    fields: [membershipTiers.creatorId],
    references: [creators.id],
  }),
  subscriptions: many(subscriptions),
}));

export const postsRelations = relations(posts, ({ one }) => ({
  creator: one(creators, { fields: [posts.creatorId], references: [creators.id] }),
  tier: one(membershipTiers, {
    fields: [posts.tierId],
    references: [membershipTiers.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  user: one(users, { fields: [payments.userId], references: [users.id] }),
  creator: one(creators, { fields: [payments.creatorId], references: [creators.id] }),
  tier: one(membershipTiers, {
    fields: [payments.tierId],
    references: [membershipTiers.id],
  }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, { fields: [subscriptions.userId], references: [users.id] }),
  tier: one(membershipTiers, {
    fields: [subscriptions.tierId],
    references: [membershipTiers.id],
  }),
  creator: one(creators, {
    fields: [subscriptions.creatorId],
    references: [creators.id],
  }),
}));

// ── Inferred types ──────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Creator = typeof creators.$inferSelect;
export type MembershipTier = typeof membershipTiers.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
