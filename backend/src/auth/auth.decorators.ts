import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Role, User } from '../users/user.entity.js';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

export type AuthenticatedRequest = Request & { user: User };

// Every route requires a session by default; this opens one to visitors
// (login, health check).
export const Public = () => SetMetadata(IS_PUBLIC, true);

// Restricts a route to the given roles. Checked by AuthGuard, server side.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

// Account of the logged-in user, set by AuthGuard. Services filter with it,
// never with an id sent by the client.
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): User =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
