import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import { parseSimulationDto } from './dto/simulation.dto.js';
import { ExecutionsService } from './executions.service.js';

@Controller('api/executions')
@Roles('admin')
export class ExecutionsController {
  constructor(private readonly executions: ExecutionsService) {}

  @Get()
  list() {
    return this.executions.list();
  }

  // Same body as a simulation, but the run is saved.
  @Post()
  create(@Body() body: unknown) {
    return this.executions.create(parseSimulationDto(body));
  }

  @Get(':executionId')
  get(@Param('executionId', ParseIntPipe) id: number) {
    return this.executions.get(id);
  }

  // 200, not 201: a replay creates nothing.
  @Post(':executionId/replay')
  @HttpCode(200)
  replay(@Param('executionId', ParseIntPipe) id: number) {
    return this.executions.replay(id);
  }
}
