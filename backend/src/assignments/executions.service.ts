import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ConfigurationDto } from '../rules/dto/configuration.dto.js';
import { AssignmentsService } from './assignments.service.js';
import type { SimulationDto } from './dto/simulation.dto.js';
import { Execution } from './execution.entity.js';
import {
  compareOutcomes,
  type Comparison,
  computeFromSnapshot,
} from './snapshot.js';
import {
  type AssignmentOutcome,
  type AssignmentStatistics,
  summarize,
} from './summary.js';

export type ExecutionSummary = {
  id: number;
  configurationId: number | null;
  configurationName: string;
  algorithm: string;
  createdAt: Date;
  statistics: AssignmentStatistics;
};

export type ExecutionView = ExecutionSummary &
  AssignmentOutcome & { parameters: ConfigurationDto };

function toSummary(execution: Execution): ExecutionSummary {
  const { id, configurationId, parameters, createdAt, statistics } = execution;
  return {
    id,
    configurationId,
    configurationName: parameters.name,
    algorithm: parameters.algorithm,
    createdAt,
    statistics,
  };
}

function toView(execution: Execution): ExecutionView {
  const { parameters, rounds, results } = execution;
  return { ...toSummary(execution), parameters, rounds, results };
}

// Executions are only created and read: no method changes a saved one.
@Injectable()
export class ExecutionsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly assignments: AssignmentsService,
  ) {}

  async create(dto: SimulationDto): Promise<ExecutionView> {
    const { parameters, input, outcome } = await this.assignments.launch(dto);
    const execution = await this.dataSource.getRepository(Execution).save({
      configurationId: dto.configurationId,
      parameters,
      input,
      ...outcome,
    });
    return toView(execution as Execution);
  }

  // Most recent first, without the heavy columns (input, rounds, results).
  async list(): Promise<ExecutionSummary[]> {
    const executions = await this.dataSource.getRepository(Execution).find({
      select: {
        id: true,
        configurationId: true,
        createdAt: true,
        parameters: true,
        statistics: true,
      },
      order: { id: 'DESC' },
    });
    return executions.map(toSummary);
  }

  async get(id: number): Promise<ExecutionView> {
    return toView(await this.load(id));
  }

  // Computes again from the copy, never from the current data, and compares.
  // Nothing is saved.
  async replay(id: number): Promise<{ executionId: number } & Comparison> {
    const execution = await this.load(id);
    const replayed = summarize(
      computeFromSnapshot(execution.parameters, execution.input),
    );
    return { executionId: id, ...compareOutcomes(execution, replayed) };
  }

  private async load(id: number): Promise<Execution> {
    const execution = await this.dataSource
      .getRepository(Execution)
      .findOneBy({ id });
    if (!execution) {
      throw new NotFoundException(`L'exécution ${id} n'existe pas.`);
    }
    return execution;
  }
}
