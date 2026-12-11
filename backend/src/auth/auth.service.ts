import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { DataSource } from 'typeorm';
import { User } from '../users/user.entity.js';
import { Session } from './session.entity.js';

export const SESSION_COOKIE = 'sid';
export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

// Only the hash of the token is stored, the token itself stays in the cookie.
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Reads the session token from the Cookie header.
export function readSessionToken(
  cookieHeader: string | undefined,
): string | undefined {
  for (const cookie of cookieHeader?.split(';') ?? []) {
    const [name, value] = cookie.trim().split('=');
    if (name === SESSION_COOKIE && value) return value;
  }
  return undefined;
}

@Injectable()
export class AuthService {
  // Checked when the email is unknown, so the response time does not reveal
  // which emails have an account.
  private readonly unknownUserHash = argon2.hash(randomBytes(16));

  constructor(private readonly dataSource: DataSource) {}

  // Returns the user and a new session token, or null if the email or the
  // password is wrong (the caller does not learn which one).
  async login(
    email: string,
    password: string,
  ): Promise<{ user: User; token: string; expiresAt: Date } | null> {
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ email: email.trim().toLowerCase() });
    const valid = await argon2.verify(
      user?.passwordHash ?? (await this.unknownUserHash),
      password,
    );
    if (!user || !valid) return null;

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    await this.dataSource
      .getRepository(Session)
      .insert({ id: hashToken(token), userId: user.id, expiresAt });
    return { user, token, expiresAt };
  }

  // The user of a valid session, or null. Expired sessions are deleted.
  async authenticate(token: string): Promise<User | null> {
    const sessions = this.dataSource.getRepository(Session);
    const session = await sessions.findOne({
      where: { id: hashToken(token) },
      relations: { user: true },
    });
    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await sessions.delete(session.id);
      return null;
    }
    return session.user;
  }

  async logout(token: string): Promise<void> {
    await this.dataSource.getRepository(Session).delete(hashToken(token));
  }
}
