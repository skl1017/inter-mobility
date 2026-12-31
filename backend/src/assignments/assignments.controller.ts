import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import { AssignmentsService } from './assignments.service.js';
import { parseSimulationDto } from './dto/simulation.dto.js';

@Controller('api/simulations')
@Roles('admin')
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  // 200, not 201: a simulation is a trial, nothing is saved. A saved run is
  // an execution (ExecutionsController).
  @Post()
  @HttpCode(200)
  simulate(@Body() body: unknown) {
    return this.assignments.simulate(parseSimulationDto(body));
  }
}
