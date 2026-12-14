import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import { parseRegenerateDto } from './dto/regenerate.dto.js';
import {
  GenerationService,
  type GenerationView,
  type RegenerationResult,
} from './generation.service.js';

@Controller('api/generation')
@Roles('admin')
export class GenerationController {
  constructor(private readonly generation: GenerationService) {}

  // The global seed, and the seed really used by each generated field.
  @Get()
  get(): Promise<GenerationView> {
    return this.generation.get();
  }

  // 200, not 201: the regeneration replaces existing values, it creates nothing.
  @Post('regenerate')
  @HttpCode(200)
  regenerate(@Body() body: unknown): Promise<RegenerationResult> {
    return this.generation.regenerate(parseRegenerateDto(body));
  }
}
