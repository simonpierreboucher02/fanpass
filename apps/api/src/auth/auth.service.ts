import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHash } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { DRIZZLE, Database } from '../db/drizzle.module';
import {
  passwordResetTokens,
  refreshTokens,
  users,
} from '../db/schema';
import { JwtPayload } from './strategies/jwt.strategy';
import {
  LoginDto,
  RegisterDto,
  RequestResetDto,
  ResetPasswordDto,
} from './dto/auth.dto';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.db.query.users.findFirst({
      where: eq(users.username, dto.username),
    });
    if (existing) throw new ConflictException('username already taken');

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const [user] = await this.db
      .insert(users)
      .values({
        username: dto.username,
        passwordHash,
        email: dto.email,
        displayName: dto.displayName ?? dto.username,
        walletAddress: dto.walletAddress,
      })
      .returning();

    return this.issueTokens(user.id, user.username, user.role);
  }

  async login(dto: LoginDto) {
    const user = await this.db.query.users.findFirst({
      where: eq(users.username, dto.username),
    });
    if (!user) throw new UnauthorizedException('invalid credentials');

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('invalid credentials');

    return this.issueTokens(user.id, user.username, user.role);
  }

  async refresh(rawToken: string) {
    const payload = await this.verifyRefreshJwt(rawToken);
    const tokenHash = this.sha256(rawToken);

    const stored = await this.db.query.refreshTokens.findFirst({
      where: and(
        eq(refreshTokens.userId, payload.sub),
        eq(refreshTokens.tokenHash, tokenHash),
        isNull(refreshTokens.revokedAt),
        gt(refreshTokens.expiresAt, new Date()),
      ),
    });
    if (!stored) throw new UnauthorizedException('invalid refresh token');

    // Rotate: revoke the used token, issue a fresh pair.
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.id, stored.id));

    return this.issueTokens(payload.sub, payload.username, payload.role);
  }

  async logout(userId: string, rawToken: string) {
    const tokenHash = this.sha256(rawToken);
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          eq(refreshTokens.tokenHash, tokenHash),
        ),
      );
    return { success: true };
  }

  /**
   * MVP password reset: returns a one-time token to the caller. No email is
   * sent — the user stores it and presents it to resetPassword().
   */
  async requestReset(dto: RequestResetDto) {
    const user = await this.db.query.users.findFirst({
      where: eq(users.username, dto.username),
    });
    // Always return a token shape to avoid leaking which usernames exist…
    // but only persist one when the user actually exists.
    const raw = randomBytes(32).toString('hex');
    if (user) {
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour
      await this.db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash: this.sha256(raw),
        expiresAt,
      });
    }
    return {
      resetToken: raw,
      note: 'Store this token securely. It is shown only once and expires in 1 hour.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.sha256(dto.resetToken);
    const record = await this.db.query.passwordResetTokens.findFirst({
      where: and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date()),
      ),
    });
    if (!record) throw new UnauthorizedException('invalid or expired reset token');

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, record.userId));
      await tx
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, record.id));
      // Revoke all refresh tokens on password change.
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.userId, record.userId));
    });

    return { success: true };
  }

  // ── internals ─────────────────────────────────────────────────────

  private async issueTokens(
    userId: string,
    username: string,
    role: 'fan' | 'creator' | 'admin',
  ) {
    const payload: JwtPayload = { sub: userId, username, role };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get('JWT_ACCESS_TTL', '900s'),
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get('JWT_REFRESH_TTL', '30d'),
    });

    const decoded = this.jwt.decode(refreshToken) as { exp: number };
    await this.db.insert(refreshTokens).values({
      userId,
      tokenHash: this.sha256(refreshToken),
      expiresAt: new Date(decoded.exp * 1000),
    });

    return {
      accessToken,
      refreshToken,
      user: { id: userId, username, role },
    };
  }

  private async verifyRefreshJwt(token: string): Promise<JwtPayload> {
    try {
      return await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('invalid refresh token');
    }
  }

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
