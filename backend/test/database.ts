import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { CreateDestinations1794909100922 } from '../src/database/migrations/1794909100922-CreateDestinations.js';
import { CreateStudentsAndWishes1794911230292 } from '../src/database/migrations/1794911230292-CreateStudentsAndWishes.js';
import { CreateRules1794915858828 } from '../src/database/migrations/1794915858828-CreateRules.js';

// All migrations, in order. Tests run on TypeScript sources, so the
// `migrations/*.js` path of the data source finds nothing: list them here.
export const migrations = [
  CreateDestinations1794909100922,
  CreateStudentsAndWishes1794911230292,
  CreateRules1794915858828,
];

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
