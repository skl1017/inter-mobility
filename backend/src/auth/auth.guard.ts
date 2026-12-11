import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../users/user.entity.js';
import {
  type AuthenticatedRequest,
  IS_PUBLIC,
  ROLES,
} from './auth.decorators.js';
import { AuthService, readSessionToken } from './auth.service.js';

// Registered for every route: a session is required unless the route is
// @Public(), and the role must match @Roles() when present.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSessionToken(request.headers.cookie);
    const user = token ? await this.authService.authenticate(token) : null;
    if (!user) {
      throw new UnauthorizedException(
        'Connectez-vous pour accéder à cette page.',
      );
    }
    request.user = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES,
      targets,
    );
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException("Vous n'avez pas accès à cette ressource.");
    }
    return true;
  }
}
