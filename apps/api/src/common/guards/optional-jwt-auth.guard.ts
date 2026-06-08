import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Authenticates if a valid token is present, but never rejects the request.
 * request.user is populated when a token is valid, otherwise undefined.
 * Use on public routes whose output depends on the viewer (e.g. gated feeds).
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  // Override so an unauthenticated request is allowed through with no user.
  handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser {
    return user || (undefined as TUser);
  }

  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }
}
