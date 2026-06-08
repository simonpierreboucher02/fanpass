import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE, Database } from '../db/drizzle.module';
import { membershipTiers } from '../db/schema';
import { CreatorsService } from '../creators/creators.service';
import { CreateTierDto, UpdateTierDto } from './dto/tiers.dto';

@Injectable()
export class TiersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly creators: CreatorsService,
  ) {}

  async create(userId: string, dto: CreateTierDto) {
    const creator = await this.creators.requireCreator(userId);
    const [tier] = await this.db
      .insert(membershipTiers)
      .values({
        creatorId: creator.id,
        name: dto.name,
        description: dto.description,
        monthlyPriceUsdc: dto.monthlyPriceUsdc.toFixed(6),
        benefits: dto.benefits ? JSON.stringify(dto.benefits) : null,
      })
      .returning();
    return this.serialize(tier);
  }

  async listForCreator(userId: string) {
    const creator = await this.creators.requireCreator(userId);
    const tiers = await this.db.query.membershipTiers.findMany({
      where: eq(membershipTiers.creatorId, creator.id),
      orderBy: (t, { asc }) => asc(t.monthlyPriceUsdc),
    });
    return tiers.map((t) => this.serialize(t));
  }

  async update(userId: string, tierId: string, dto: UpdateTierDto) {
    const tier = await this.ownedTier(userId, tierId);
    const [updated] = await this.db
      .update(membershipTiers)
      .set({
        name: dto.name ?? tier.name,
        description: dto.description ?? tier.description,
        monthlyPriceUsdc:
          dto.monthlyPriceUsdc !== undefined
            ? dto.monthlyPriceUsdc.toFixed(6)
            : tier.monthlyPriceUsdc,
        benefits:
          dto.benefits !== undefined
            ? JSON.stringify(dto.benefits)
            : tier.benefits,
        isActive: dto.isActive ?? tier.isActive,
        updatedAt: new Date(),
      })
      .where(eq(membershipTiers.id, tierId))
      .returning();
    return this.serialize(updated);
  }

  async remove(userId: string, tierId: string) {
    await this.ownedTier(userId, tierId);
    // Soft-delete by deactivating to preserve historical subscriptions.
    await this.db
      .update(membershipTiers)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(membershipTiers.id, tierId));
    return { success: true };
  }

  async findByIdOrThrow(tierId: string) {
    const tier = await this.db.query.membershipTiers.findFirst({
      where: eq(membershipTiers.id, tierId),
    });
    if (!tier) throw new NotFoundException('tier not found');
    return tier;
  }

  private async ownedTier(userId: string, tierId: string) {
    const creator = await this.creators.requireCreator(userId);
    const tier = await this.db.query.membershipTiers.findFirst({
      where: and(
        eq(membershipTiers.id, tierId),
        eq(membershipTiers.creatorId, creator.id),
      ),
    });
    if (!tier) throw new ForbiddenException('tier not found or not owned by you');
    return tier;
  }

  private serialize(tier: typeof membershipTiers.$inferSelect) {
    return {
      ...tier,
      monthlyPriceUsdc: Number(tier.monthlyPriceUsdc),
      benefits: tier.benefits ? (JSON.parse(tier.benefits) as string[]) : [],
    };
  }
}
