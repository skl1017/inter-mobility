// Entry point of `npm run seed`: applies pending migrations, then loads the
// destinations and the generated students into the configured database.
import { DataSource } from 'typeorm';
import { dataSourceOptions, runMigrations } from '../data-source.js';
import { seedDatabase } from './seed.js';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

await runMigrations(url);

const dataSource = new DataSource(dataSourceOptions(url));
await dataSource.initialize();
try {
  const summary = await seedDatabase(dataSource);
  console.log(
    `Base remplie : ${summary.destinations} destinations, ${summary.attributes} attributs, ${summary.students} étudiants, ${summary.wishes} vœux.`,
  );
} finally {
  await dataSource.destroy();
}
