import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lt } from 'drizzle-orm';
import { DRIZZLE, Database } from '../db/drizzle.module';
import { Payment, subscriptions } from '../db/schema';

const MONTH_MS = 1000 * 60 * 60 * 24 * 30;

@Injectable()
export class SubscriptionsService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Activate or renew a subscription based on a confirmed payment. If an
   * active subscription already exists for this user+tier, extend it by a
   * month from its current expiry; otherwise start a fresh month.
   */
  async activateFromPayment(payment: Payment): Promise<void> {
    const now = new Date();
    const existing = await this.db.query.subscriptions.findFirst({
      where: and(
        eq(subscriptions.userId, payment.userId),
        eq(subscriptions.tierId, payment.tierId),
      ),
    });

    if (existing) {
      const base =
        existing.active && existing.expiresAt > now ? existing.expiresAt : now;
      const expiresAt = new Date(base.getTime() + MONTH_MS);
      await this.db
        .update(subscriptions)
        .set({
          active: true,
          expiresAt,
          paymentId: payment.id,
          updatedAt: now,
        })
        .where(eq(subscriptions.id, existing.id));
      return;
    }

    await this.db.insert(subscriptions).values({
      userId: payment.userId,
      tierId: payment.tierId,
      creatorId: payment.creatorId,
      paymentId: payment.id,
      startsAt: now,
      expiresAt: new Date(now.getTime() + MONTH_MS),
      active: true,
    });
  }

  async listMine(userId: string) {
    return this.db.query.subscriptions.findMany({
      where: eq(subscriptions.userId, userId),
      with: { tier: true, creator: true },
      orderBy: (s, { desc }) => desc(s.createdAt),
    });
  }

  /** Tier IDs the user currently has active access to for a given creator. */
  async activeTierIds(userId: string, creatorId: string): Promise<Set<string>> {
    const rows = await this.db.query.subscriptions.findMany({
      where: and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.creatorId, creatorId),
        eq(subscriptions.active, true),
        gt(subscriptions.expiresAt, new Date()),
      ),
      columns: { tierId: true },
    });
    return new Set(rows.map((r) => r.tierId));
  }

  async hasActiveForCreator(userId: string, creatorId: string): Promise<boolean> {
    const ids = await this.activeTierIds(userId, creatorId);
    return ids.size > 0;
  }

  /** Deactivate subscriptions whose expiry has passed. Run on a schedule. */
  async expireStale(): Promise<number> {
    const result = await this.db
      .update(subscriptions)
      .set({ active: false, updatedAt: new Date() })
      .where(
        and(
          eq(subscriptions.active, true),
          lt(subscriptions.expiresAt, new Date()),
        ),
      )
      .returning({ id: subscriptions.id });
    return result.length;
  }
}
