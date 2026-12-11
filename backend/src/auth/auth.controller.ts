import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import type { User } from '../users/user.entity.js';
import { CurrentUser, Public } from './auth.decorators.js';
import {
  AuthService,
  readSessionToken,
  SESSION_COOKIE,
  SESSION_DURATION_MS,
} from './auth.service.js';
import { parseLoginDto } from './dto/login.dto.js';

export type Account = Pick<User, 'id' | 'email' | 'role'>;

// Never sends the password hash back.
function toAccount({ id, email, role }: User): Account {
  return { id, email, role };
}

// HttpOnly: unreadable from JavaScript. SameSite=Lax: not sent by cross-site
// POST requests. Secure in production, where the site is served over HTTPS.
function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Account> {
    const { email, password } = parseLoginDto(body);
    const session = await this.authService.login(email, password);
    if (!session) {
      throw new UnauthorizedException('Email ou mot de passe incorrect.');
    }
    response.cookie(SESSION_COOKIE, session.token, {
      ...cookieOptions(),
      maxAge: SESSION_DURATION_MS,
    });
    return toAccount(session.user);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = readSessionToken(request.headers.cookie);
    if (token) await this.authService.logout(token);
    response.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get('me')
  me(@CurrentUser() user: User): Account {
    return toAccount(user);
  }
}
