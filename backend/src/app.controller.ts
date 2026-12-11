import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { Public, Roles } from './auth/auth.decorators.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('api/health')
  getApiHealth(): { status: 'ok' } {
    return this.appService.getApiHealth();
  }

  @Roles('admin')
  @Get('api/database/migrations')
  getApiDatabaseMigrations(): ReturnType<
    AppService['getApiDatabaseMigrations']
  > {
    return this.appService.getApiDatabaseMigrations();
  }
}
