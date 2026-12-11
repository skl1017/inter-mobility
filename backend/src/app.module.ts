import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AssignmentsModule } from './assignments/assignments.module.js';
import { AuthModule } from './auth/auth.module.js';
import { dataSourceOptions, runMigrations } from './database/data-source.js';
import { DestinationsModule } from './destinations/destinations.module.js';
import { RulesModule } from './rules/rules.module.js';
import { StudentsModule } from './students/students.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: async () => {
        console.log('[boot] typeorm factory start');
        console.log('[boot] VERCEL =', process.env.VERCEL);
        if (process.env.VERCEL !== '1') {
          console.log('[boot] running migrations');
          await runMigrations(
            process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
          );
          console.log('[boot] migrations done');
        }
        console.log('[boot] building options');

        return {
          ...dataSourceOptions(
            process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL,
          ),
          entities: [],
          autoLoadEntities: true,
          migrationsRun: false,
          retryAttempts: 3,
          retryDelay: 10,
        };
      },
    }),
    AuthModule,
    DestinationsModule,
    StudentsModule,
    RulesModule,
    AssignmentsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
