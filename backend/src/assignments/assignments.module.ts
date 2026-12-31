import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentsController } from './assignments.controller.js';
import { AssignmentsService } from './assignments.service.js';
import { Execution } from './execution.entity.js';
import { ExecutionsController } from './executions.controller.js';
import { ExecutionsService } from './executions.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Execution])],
  controllers: [AssignmentsController, ExecutionsController],
  providers: [AssignmentsService, ExecutionsService],
})
export class AssignmentsModule {}
