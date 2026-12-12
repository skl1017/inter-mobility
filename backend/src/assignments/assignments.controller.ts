import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import { RulesValidationError } from '../rules/validation.js';
import { AssignmentsService } from './assignments.service.js';
import { parseSimulationDto } from './dto/simulation.dto.js';

@Controller('api/simulations')
@Roles('admin')
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  // 200, not 201: nothing is saved until executions exist (#53).
  @Post()
  @HttpCode(200)
  async simulate(@Body() body: unknown) {
    const { configurationId } = parseSimulationDto(body);
    try {
      return await this.assignments.simulate(configurationId);
    } catch (error) {
      // Incomplete data or configuration: the computation refuses to run.
      if (error instanceof RulesValidationError) {
        throw new UnprocessableEntityException(error.message);
      }
      throw error;
    }
  }
}
