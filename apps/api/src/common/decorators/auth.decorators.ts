import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@atelier-zero/shared-types';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
}

export const IS_PUBLIC_KEY = 'az:isPublic';
export const IS_OPTIONAL_AUTH_KEY = 'az:isOptionalAuth';
export const ROLES_KEY = 'az:roles';

/** Route is open to everyone. If a valid token is present the user is still attached. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Route works for guests, but attaches the authenticated user when a valid token is present. */
export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH_KEY, true);

/** Route requires one of the listed roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  const request = ctx.switchToHttp().getRequest();
  return request.user as AuthUser | undefined;
});
