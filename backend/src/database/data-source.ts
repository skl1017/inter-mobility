import { DataSource, DataSourceOptions } from 'typeorm';
import { CreateDestinations1794909100922 } from './migrations/1794909100922-CreateDestinations.js';
import { CreateStudentsAndWishes1794911230292 } from './migrations/1794911230292-CreateStudentsAndWishes.js';
import { CreateRules1794915858828 } from './migrations/1794915858828-CreateRules.js';
import { CreateUsersAndSessions1796992208608 } from './migrations/1796992208608-CreateUsersAndSessions.js';
import { AddGenerationSeeds1797260000000 } from './migrations/1797260000000-AddGenerationSeeds.js';
import { CreateExecutions1798700000000 } from './migrations/1798700000000-CreateExecutions.js';

export const migrations = [
  CreateDestinations1794909100922,
  CreateStudentsAndWishes1794911230292,
  CreateRules1794915858828,
  CreateUsersAndSessions1796992208608,
  AddGenerationSeeds1797260000000,
  CreateExecutions1798700000000,
];

// Shared by the Nest app and TypeORM CLI; entity paths resolve from compiled dist/.
export function dataSourceOptions(url: string | undefined): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [`${import.meta.dirname}/../**/*.entity.js`],
    migrations,
  };
}

export default new DataSource(
  dataSourceOptions(
    process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  ),
);

export async function runMigrations(url: string | undefined): Promise<void> {
  if (!url) {
    throw new Error(
      'DATABASE_URL or DATABASE_URL_UNPOOLED must be configured.',
    );
  }

  const migrationDataSource = new DataSource({
    ...dataSourceOptions(url),
    entities: [],
    migrationsRun: false,
  });

  await migrationDataSource.initialize();
  try {
    await migrationDataSource.runMigrations();
  } finally {
    await migrationDataSource.destroy();
  }
}
