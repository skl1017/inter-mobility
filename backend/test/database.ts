import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { migrations } from '../src/database/data-source.js';

// Share the application's migration registry with database integration tests.
export { migrations };

// Demo passwords given to the seed in tests.
export const TEST_PASSWORDS = { student: 'student-test', admin: 'admin-test' };

export interface TestDatabase {
  url: string;
  stop: () => Promise<void>;
}

// Starts an empty, in-process PostgreSQL (PGlite) on a free port, so database
// tests run in a single command, without Docker or network access.
// The server accepts one connection at a time: release query runners.
export async function startTestDatabase(): Promise<TestDatabase> {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: 0 });
  await server.start();

  return {
    url: `postgresql://postgres@${server.getServerConn()}/postgres`,
    stop: async () => {
      await server.stop();
      await db.close();
    },
  };
}
