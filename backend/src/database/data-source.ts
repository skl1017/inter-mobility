import { DataSource, DataSourceOptions } from 'typeorm';

// Shared by the Nest app and the TypeORM CLI. Paths point to compiled files:
// the CLI runs on dist/ after `nest build`.
export function dataSourceOptions(url: string | undefined): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [`${import.meta.dirname}/../**/*.entity.js`],
    migrations: [`${import.meta.dirname}/migrations/*.js`],
  };
}

export default new DataSource(dataSourceOptions(process.env.DATABASE_URL));
