import { SetMetadata } from '@nestjs/common';

export type Role = 'fan' | 'creator' | 'admin';

export const ROLES_KEY = 'roles';

/** Restricts a route to the given user roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
