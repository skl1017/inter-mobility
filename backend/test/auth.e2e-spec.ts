import { createHash } from 'node:crypto';
import request from 'supertest';
import { Session } from '../src/auth/session.entity.js';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Authentication and roles (e2e)', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const loginStudent = (n: number) =>
    login(testApp.app, studentEmail(n), TEST_PASSWORDS.student);
  const loginAdmin = () =>
    login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);

  beforeAll(async () => {
    testApp = await startTestApp();
  });

  afterAll(async () => {
    await testApp.stop();
  });

  describe('login', () => {
    it('returns the account without its password hash and sets a secure session cookie', async () => {
      const response = await http()
        .post('/api/auth/login')
        .send({ email: studentEmail(1), password: TEST_PASSWORDS.student })
        .expect(200);

      expect(response.body).toEqual({
        id: 1,
        email: studentEmail(1),
        role: 'student',
      });
      const cookie = (response.get('Set-Cookie') ?? [])[0];
      expect(cookie).toMatch(/^sid=[\w-]{43};/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Max-Age=28800');
    });

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const wrongPassword = await http()
        .post('/api/auth/login')
        .send({ email: studentEmail(1), password: 'wrong' })
        .expect(401);
      const unknownEmail = await http()
        .post('/api/auth/login')
        .send({ email: 'nobody@inter-mobility.example', password: 'wrong' })
        .expect(401);

      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect(wrongPassword.body.message).toBe(
        'Email ou mot de passe incorrect.',
      );
      expect(wrongPassword.get('Set-Cookie')).toBeUndefined();
    });

    it('names each invalid field with a suggestion', async () => {
      const response = await http()
        .post('/api/auth/login')
        .send({ email: 'not-an-email' })
        .expect(400);

      expect(response.body.errors).toEqual([
        {
          field: 'email',
          message: 'Saisissez une adresse email, par exemple nom@example.org.',
        },
        { field: 'password', message: 'Saisissez votre mot de passe.' },
      ]);
    });

    it('stores only the hash of the session token', async () => {
      const cookie = await loginStudent(2);
      const token = cookie.split('=')[1];

      const sessions = testApp.dataSource.getRepository(Session);
      expect(await sessions.existsBy({ id: token })).toBe(false);
      expect(
        await sessions.existsBy({
          id: createHash('sha256').update(token).digest('hex'),
        }),
      ).toBe(true);
    });
  });

  describe('session', () => {
    it('rejects a request without a session or with an unknown one', async () => {
      await http().get('/api/auth/me').expect(401);
      await http()
        .get('/api/auth/me')
        .set('Cookie', 'sid=forged-token')
        .expect(401);
    });

    it('identifies the user by the session only, never by an id sent by the client', async () => {
      const first = await loginStudent(1);
      const second = await loginStudent(2);

      const me = await http()
        .get('/api/auth/me?id=2')
        .set('Cookie', first)
        .expect(200);
      expect(me.body).toEqual({
        id: 1,
        email: studentEmail(1),
        role: 'student',
      });
      const other = await http()
        .get('/api/auth/me')
        .set('Cookie', second)
        .expect(200);
      expect(other.body.id).toBe(2);
    });

    it('rejects and deletes an expired session', async () => {
      const cookie = await loginStudent(3);
      const id = createHash('sha256')
        .update(cookie.split('=')[1])
        .digest('hex');
      const sessions = testApp.dataSource.getRepository(Session);
      await sessions.update(id, { expiresAt: new Date(Date.now() - 1000) });

      await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
      expect(await sessions.existsBy({ id })).toBe(false);
    });

    it('ends the session on logout', async () => {
      const cookie = await loginStudent(1);

      const response = await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie)
        .expect(204);

      expect((response.get('Set-Cookie') ?? [])[0]).toMatch(
        /^sid=;.*Expires=Thu, 01 Jan 1970/,
      );
      await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
    });
  });

  describe('roles', () => {
    it('answers 403 to a student on an admin route', async () => {
      const cookie = await loginStudent(1);

      const response = await http()
        .get('/api/database/migrations')
        .set('Cookie', cookie)
        .expect(403);
      expect(response.body.message).toBe(
        "Vous n'avez pas accès à cette ressource.",
      );
    });

    it('answers 401 to a visitor on an admin route', async () => {
      await http().get('/api/database/migrations').expect(401);
    });

    it('lets an admin use an admin route', async () => {
      const cookie = await loginAdmin();

      await http()
        .get('/api/database/migrations')
        .set('Cookie', cookie)
        .expect(200);
    });
  });
});
