import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('api/health')
  getApiHealth(): { status: 'ok' } {
    return this.appService.getApiHealth();
  }

  @Get('api/database/migrations')
  getApiDatabaseMigrations(): ReturnType<
    AppService['getApiDatabaseMigrations']
  > {
    return this.appService.getApiDatabaseMigrations();
  }
}
