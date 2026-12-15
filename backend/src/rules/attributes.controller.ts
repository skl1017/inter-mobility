import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import { type AttributeView, RulesService } from './rules.service.js';

@Controller('api/attributes')
@Roles('admin')
export class AttributesController {
  constructor(private readonly rules: RulesService) {}

  @Get()
  list(): Promise<AttributeView[]> {
    return this.rules.listAttributes();
  }
}
