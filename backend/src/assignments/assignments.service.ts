import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import { Attribute } from '../rules/attribute.entity.js';
import { Configuration } from '../rules/configuration.entity.js';
import { Student } from '../students/student.entity.js';
import {
  ALGORITHMS,
  type AssignmentResult,
  computeAssignment,
} from './assignment.js';
import type { SimulationDto } from './dto/simulation.dto.js';
import { summarize } from './summary.js';

@Injectable()
export class AssignmentsService {
  constructor(private readonly dataSource: DataSource) {}

  // Loads the data from the database; the computation is done in memory by
  // computeAssignment.
  async run(configurationId: number): Promise<AssignmentResult> {
    const configuration = await this.loadConfiguration(configurationId);
    return this.compute(configuration, configuration.algorithm);
  }

  // Runs an assignment and returns what the admin reads: statistics and
  // one line per student. Nothing is saved yet (#53).
  // `algorithm` replaces the one of the configuration for this run only.
  async simulate({ configurationId, algorithm }: SimulationDto) {
    const configuration = await this.loadConfiguration(configurationId);
    const usedAlgorithm = algorithm ?? configuration.algorithm;
    const { statistics, rounds, results } = summarize(
      await this.compute(configuration, usedAlgorithm),
    );
    return {
      configurationId: configuration.id,
      configurationName: configuration.name,
      algorithm: usedAlgorithm,
      statistics,
      rounds,
      results,
    };
  }

  private async loadConfiguration(id: number): Promise<Configuration> {
    const configuration = await this.dataSource
      .getRepository(Configuration)
      .findOne({ where: { id }, relations: { criteria: true } });
    if (!configuration) {
      throw new NotFoundException(`La configuration ${id} n'existe pas.`);
    }
    if (!Object.hasOwn(ALGORITHMS, configuration.algorithm)) {
      throw new UnprocessableEntityException(
        `Algorithme « ${configuration.algorithm} » inconnu. Choisissez parmi : ${Object.keys(ALGORITHMS).join(', ')}.`,
      );
    }
    return configuration;
  }

  private async compute(
    configuration: Configuration,
    algorithm: string,
  ): Promise<AssignmentResult> {
    const attributes = await this.dataSource.getRepository(Attribute).find();
    const students = await this.dataSource.getRepository(Student).find({
      relations: { wishes: true },
      order: { id: 'ASC' },
    });
    const destinations = await this.dataSource
      .getRepository(Destination)
      .find({ order: { id: 'ASC' } });

    return computeAssignment({
      algorithm,
      criteria: configuration.criteria,
      attributes,
      students: students.map(({ id, attributes, wishes }) => ({
        id,
        attributes,
        wishes: [...wishes]
          .sort((a, b) => a.rank - b.rank)
          .map((wish) => wish.destinationId),
      })),
      destinations,
    });
  }
}
