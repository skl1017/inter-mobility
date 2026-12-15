import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import {
  parseAttributeDto,
  parseAttributeNameDto,
} from './dto/attribute.dto.js';
import { type AttributeView, RulesService } from './rules.service.js';

@Controller('api/attributes')
@Roles('admin')
export class AttributesController {
  constructor(private readonly rules: RulesService) {}

  @Get()
  list(): Promise<AttributeView[]> {
    return this.rules.listAttributes();
  }

  @Post()
  create(@Body() body: unknown): Promise<AttributeView> {
    return this.rules.createAttribute(parseAttributeDto(body));
  }

  @Patch(':key')
  rename(
    @Param('key') key: string,
    @Body() body: unknown,
  ): Promise<AttributeView> {
    return this.rules.renameAttribute(key, parseAttributeNameDto(body).name);
  }
}
