import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE, Database } from '../db/drizzle.module';
import { Post, posts, users } from '../db/schema';
import { CreatorsService } from '../creators/creators.service';
import { TiersService } from '../tiers/tiers.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CreatePostDto, UpdatePostDto } from './dto/posts.dto';

@Injectable()
export class PostsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly creators: CreatorsService,
    private readonly tiers: TiersService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async create(userId: string, dto: CreatePostDto) {
    const creator = await this.creators.requireCreator(userId);

    if (dto.visibility === 'tier') {
      if (!dto.tierId) throw new BadRequestException('tierId required for tier posts');
      const tier = await this.tiers.findByIdOrThrow(dto.tierId);
      if (tier.creatorId !== creator.id) {
        throw new ForbiddenException('tier does not belong to you');
      }
    }

    const [post] = await this.db
      .insert(posts)
      .values({
        creatorId: creator.id,
        tierId: dto.visibility === 'tier' ? dto.tierId : null,
        title: dto.title,
        content: dto.content,
        type: dto.type,
        visibility: dto.visibility,
        mediaUrl: dto.mediaUrl,
        publishedAt: new Date(),
      })
      .returning();
    return post;
  }

  async update(userId: string, postId: string, dto: UpdatePostDto) {
    const { creator, post } = await this.ownedPost(userId, postId);
    if (dto.visibility === 'tier' || (post.visibility === 'tier' && dto.tierId)) {
      if (dto.tierId) {
        const tier = await this.tiers.findByIdOrThrow(dto.tierId);
        if (tier.creatorId !== creator.id) {
          throw new ForbiddenException('tier does not belong to you');
        }
      }
    }
    const [updated] = await this.db
      .update(posts)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(posts.id, postId))
      .returning();
    return updated;
  }

  async remove(userId: string, postId: string) {
    await this.ownedPost(userId, postId);
    await this.db.delete(posts).where(eq(posts.id, postId));
    return { success: true };
  }

  /** Feed for a creator's @username page, access-gated for the viewer. */
  async feedForUsername(username: string, viewerId: string | null) {
    const user = await this.db.query.users.findFirst({
      where: eq(users.username, username),
    });
    if (!user) throw new NotFoundException('creator not found');
    const creator = await this.creators.getByUserId(user.id);

    const all = await this.db.query.posts.findMany({
      where: eq(posts.creatorId, creator.id),
      orderBy: (p, { desc }) => desc(p.createdAt),
    });

    const activeTierIds = viewerId
      ? await this.subscriptions.activeTierIds(viewerId, creator.id)
      : new Set<string>();
    const isOwner = viewerId === user.id;

    return all.map((post) =>
      this.applyAccess(post, { isOwner, activeTierIds }),
    );
  }

  async getOne(postId: string, viewerId: string | null) {
    const post = await this.db.query.posts.findFirst({
      where: eq(posts.id, postId),
      with: { creator: { with: { user: true } } },
    });
    if (!post) throw new NotFoundException('post not found');

    const isOwner = viewerId === post.creator.userId;
    const activeTierIds = viewerId
      ? await this.subscriptions.activeTierIds(viewerId, post.creatorId)
      : new Set<string>();

    return this.applyAccess(post, { isOwner, activeTierIds });
  }

  // ── access control ────────────────────────────────────────────────

  private applyAccess(
    post: Post,
    ctx: { isOwner: boolean; activeTierIds: Set<string> },
  ) {
    const locked = !this.canView(post, ctx);
    if (!locked) return { ...post, locked: false };

    // Return a preview without the gated content.
    return {
      id: post.id,
      creatorId: post.creatorId,
      tierId: post.tierId,
      title: post.title,
      type: post.type,
      visibility: post.visibility,
      createdAt: post.createdAt,
      locked: true,
      content: null,
      mediaUrl: null,
    };
  }

  private canView(
    post: Post,
    ctx: { isOwner: boolean; activeTierIds: Set<string> },
  ): boolean {
    if (ctx.isOwner) return true;
    switch (post.visibility) {
      case 'public':
        return true;
      case 'subscriber':
        return ctx.activeTierIds.size > 0;
      case 'tier':
        return post.tierId != null && ctx.activeTierIds.has(post.tierId);
      default:
        return false;
    }
  }

  private async ownedPost(userId: string, postId: string) {
    const creator = await this.creators.requireCreator(userId);
    const post = await this.db.query.posts.findFirst({
      where: and(eq(posts.id, postId), eq(posts.creatorId, creator.id)),
    });
    if (!post) throw new ForbiddenException('post not found or not owned by you');
    return { creator, post };
  }
}
