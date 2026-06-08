import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, eq, gt, lte, sql, sum } from 'drizzle-orm';
import { DRIZZLE, Database } from '../db/drizzle.module';
import {
  creators,
  membershipTiers,
  payments,
  posts,
  subscriptions,
  users,
} from '../db/schema';
import { BecomeCreatorDto, UpdateCreatorDto } from './dto/creators.dto';

@Injectable()
export class CreatorsService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Promote the current user to a creator and create their creator record. */
  async become(userId: string, dto: BecomeCreatorDto) {
    const existing = await this.db.query.creators.findFirst({
      where: eq(creators.userId, userId),
    });
    if (existing) throw new ConflictException('already a creator');

    return this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ role: 'creator', updatedAt: new Date() })
        .where(eq(users.id, userId));
      const [creator] = await tx
        .insert(creators)
        .values({
          userId,
          bio: dto.bio,
          walletAddress: dto.walletAddress,
        })
        .returning();
      return creator;
    });
  }

  async getByUserId(userId: string) {
    const creator = await this.db.query.creators.findFirst({
      where: eq(creators.userId, userId),
    });
    if (!creator) throw new NotFoundException('creator profile not found');
    return creator;
  }

  /** Resolve the creator row for a user, throwing if they are not a creator. */
  async requireCreator(userId: string) {
    return this.getByUserId(userId);
  }

  async update(userId: string, dto: UpdateCreatorDto) {
    const creator = await this.getByUserId(userId);
    const [updated] = await this.db
      .update(creators)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(creators.id, creator.id))
      .returning();
    return updated;
  }

  /** Dashboard analytics for the authenticated creator. */
  async getAnalytics(userId: string) {
    const creator = await this.getByUserId(userId);
    const now = new Date();

    const revenueRow = await this.db
      .select({
        lifetime: sum(payments.amountUsdc),
        last30d: sum(
          sql`case when ${payments.confirmedAt} > now() - interval '30 days' then ${payments.amountUsdc} else 0 end`,
        ),
        last7d: sum(
          sql`case when ${payments.confirmedAt} > now() - interval '7 days' then ${payments.amountUsdc} else 0 end`,
        ),
        count: count(),
      })
      .from(payments)
      .where(
        and(
          eq(payments.creatorId, creator.id),
          eq(payments.status, 'confirmed'),
        ),
      );

    const [{ value: active }] = await this.db
      .select({ value: count() })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.creatorId, creator.id),
          eq(subscriptions.active, true),
          gt(subscriptions.expiresAt, now),
        ),
      );

    const [{ value: expired }] = await this.db
      .select({ value: count() })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.creatorId, creator.id),
          lte(subscriptions.expiresAt, now),
        ),
      );

    const [{ value: newLast30d }] = await this.db
      .select({ value: count() })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.creatorId, creator.id),
          gt(subscriptions.startsAt, sql`now() - interval '30 days'`),
        ),
      );

    const totalSubs = active + expired;
    return {
      revenue: {
        lifetimeUsdc: Number(revenueRow[0].lifetime ?? 0),
        last30dUsdc: Number(revenueRow[0].last30d ?? 0),
        last7dUsdc: Number(revenueRow[0].last7d ?? 0),
        paymentCount: revenueRow[0].count,
      },
      subscribers: {
        active,
        expired,
        newLast30d,
        churnRate: totalSubs > 0 ? Number((expired / totalSubs).toFixed(4)) : 0,
      },
    };
  }

  /** Public profile resolved by @username — the /@username page payload. */
  async getPublicProfile(username: string) {
    const user = await this.db.query.users.findFirst({
      where: eq(users.username, username),
    });
    if (!user) throw new NotFoundException('creator not found');

    const creator = await this.db.query.creators.findFirst({
      where: eq(creators.userId, user.id),
    });
    if (!creator) throw new NotFoundException('creator not found');

    const tiers = await this.db.query.membershipTiers.findMany({
      where: and(
        eq(membershipTiers.creatorId, creator.id),
        eq(membershipTiers.isActive, true),
      ),
    });

    const publicPosts = await this.db.query.posts.findMany({
      where: and(
        eq(posts.creatorId, creator.id),
        eq(posts.visibility, 'public'),
      ),
      orderBy: (p, { desc }) => desc(p.createdAt),
      limit: 20,
    });

    const [{ value: subscriberCount }] = await this.db
      .select({ value: count() })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.creatorId, creator.id),
          eq(subscriptions.active, true),
          gt(subscriptions.expiresAt, new Date()),
        ),
      );

    return {
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      bio: creator.bio,
      bannerUrl: creator.bannerUrl,
      socialLinks: creator.socialLinks ? JSON.parse(creator.socialLinks) : null,
      walletAddress: creator.walletAddress,
      subscriberCount,
      tiers,
      posts: publicPosts,
    };
  }
}
