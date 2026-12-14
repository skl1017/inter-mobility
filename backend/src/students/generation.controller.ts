import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import {
  GenerationService,
  type GenerationView,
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
}
