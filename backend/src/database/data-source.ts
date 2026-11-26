import { DataSource, DataSourceOptions } from 'typeorm';
import { CreateDestinations1794909100922 } from './migrations/1794909100922-CreateDestinations.js';
import { CreateStudentsAndWishes1794911230292 } from './migrations/1794911230292-CreateStudentsAndWishes.js';
import { CreateRules1794915858828 } from './migrations/1794915858828-CreateRules.js';

const migrations = [
  CreateDestinations1794909100922,
  CreateStudentsAndWishes1794911230292,
  CreateRules1794915858828,
];

// Shared by the Nest app and the TypeORM CLI.
export function dataSourceOptions(url: string | undefined): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [`${import.meta.dirname}/../**/*.entity.js`],
    migrations,
  };
}

export default new DataSource(dataSourceOptions(process.env.DATABASE_URL));
