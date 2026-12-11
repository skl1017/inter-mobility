import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, MigrationExecutor } from 'typeorm';

@Injectable()
export class AppService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  getHello(): string {
    return 'Hello World!';
  }

  getApiHealth(): { status: 'ok' } {
    return { status: 'ok' };
  }

  async getApiDatabaseMigrations(): Promise<{
    migrations: { id: number | undefined; timestamp: number; name: string }[];
    count: number;
  }> {
    const executedMigrations = await new MigrationExecutor(
      this.dataSource,
    ).getExecutedMigrations();
    const migrations = executedMigrations
      .sort((first, second) => first.timestamp - second.timestamp)
      .map(({ id, timestamp, name }) => ({ id, timestamp, name }));

    return { migrations, count: migrations.length };
  }
}
