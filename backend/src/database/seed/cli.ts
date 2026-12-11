// Entry point of `npm run seed`: applies pending migrations, then loads the
// destinations, the generated students and their accounts into the
// configured database.
import { DataSource } from 'typeorm';
import { dataSourceOptions, runMigrations } from '../data-source.js';
import { ADMIN_EMAIL, seedDatabase, studentEmail } from './seed.js';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

// Passwords come from the environment, never from the code.
const passwords = {
  student: process.env.SEED_STUDENT_PASSWORD ?? '',
  admin: process.env.SEED_ADMIN_PASSWORD ?? '',
};
if (!passwords.student || !passwords.admin) {
  throw new Error(
    'SEED_STUDENT_PASSWORD and SEED_ADMIN_PASSWORD must be configured (see .env.example).',
  );
}

await runMigrations(url);

const dataSource = new DataSource(dataSourceOptions(url));
await dataSource.initialize();
try {
  const summary = await seedDatabase(dataSource, { passwords });
  console.log(
    `Base remplie : ${summary.destinations} destinations, ${summary.attributes} attributs, ${summary.students} étudiants, ${summary.wishes} vœux, ${summary.accounts} comptes, ${summary.configurations} configuration(s).`,
  );
  console.log(
    `Comptes : ${studentEmail(1)} à ${studentEmail(summary.students)}, et ${ADMIN_EMAIL}.`,
  );
} finally {
  await dataSource.destroy();
}
