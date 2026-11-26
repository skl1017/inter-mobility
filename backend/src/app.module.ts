import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { dataSourceOptions } from './database/data-source.js';
import { DestinationsModule } from './destinations/destinations.module.js';
import { RulesModule } from './rules/rules.module.js';
import { StudentsModule } from './students/students.module.js';

@Module({
  imports: [
  // TypeOrmModule.forRootAsync({
    // useFactory: () => ({
      // ...dataSourceOptions(process.env.DATABASE_URL),
      // entities: [],
      // autoLoadEntities: true,
      // migrationsRun: !process.env.VERCEL, // pas de migrations au démarrage sur Vercel
      // retryAttempts: 1,
      // retryDelay: 1000,
      // extra: {
        // max: 3,
        // connectionTimeoutMillis: 8000,
      // },
    // }),
  // }),
    // DestinationsModule,
    // StudentsModule,
    // RulesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
