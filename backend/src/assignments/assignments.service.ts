import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import { Attribute } from '../rules/attribute.entity.js';
import { toConfigurationDto } from '../rules/configuration-mapping.js';
import { Configuration } from '../rules/configuration.entity.js';
import { RulesValidationError } from '../rules/validation.js';
import { GenerationSettings } from '../students/generation-settings.entity.js';
import { toGenerationView } from '../students/generation.service.js';
import { Student } from '../students/student.entity.js';
import { ALGORITHMS, type AssignmentResult } from './assignment.js';
import type { SimulationDto } from './dto/simulation.dto.js';
import { computeFromSnapshot, type Snapshot } from './snapshot.js';
import { summarize } from './summary.js';

@Injectable()
export class AssignmentsService {
  constructor(private readonly dataSource: DataSource) {}

  // Loads the data from the database; the computation is done in memory by
  // computeAssignment.
  async run(configurationId: number): Promise<AssignmentResult> {
    const { parameters, input } = await this.snapshot({ configurationId });
    return computeFromSnapshot(parameters, input);
  }

  // Runs an assignment on the current data and returns its result with the
  // copy it was computed from.
  async launch(dto: SimulationDto) {
    const { parameters, input } = await this.snapshot(dto);
    try {
      const outcome = summarize(computeFromSnapshot(parameters, input));
      return { parameters, input, outcome };
    } catch (error) {
      // Incomplete data or configuration: the computation refuses to run.
      if (error instanceof RulesValidationError) {
        throw new UnprocessableEntityException(error.message);
      }
      throw error;
    }
  }

  // A trial: returns what the admin reads (statistics and one line per
  // student) without saving anything. See ExecutionsService to save it.
  async simulate(dto: SimulationDto) {
    const { parameters, outcome } = await this.launch(dto);
    return {
      configurationId: dto.configurationId,
      configurationName: parameters.name,
      algorithm: parameters.algorithm,
      ...outcome,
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

  // Copies everything the computation reads. `algorithm` replaces the one of
  // the configuration for this run only.
  private async snapshot({
    configurationId,
    algorithm,
  }: SimulationDto): Promise<Snapshot> {
    const configuration = await this.loadConfiguration(configurationId);
    const attributes = await this.dataSource.getRepository(Attribute).find();
    const students = await this.dataSource.getRepository(Student).find({
      relations: { wishes: true },
      order: { id: 'ASC' },
    });
    const settings = await this.dataSource
      .getRepository(GenerationSettings)
      .findOneByOrFail({ id: 1 });
    const destinations = await this.dataSource
      .getRepository(Destination)
      .find({ order: { id: 'ASC' } });

    const parameters = toConfigurationDto(configuration);
    return {
      parameters: {
        ...parameters,
        algorithm: algorithm ?? parameters.algorithm,
      },
      input: {
        seeds: Object.fromEntries(
          toGenerationView(settings, attributes).fields.map(
            ({ key, effectiveSeed }) => [key, effectiveSeed],
          ),
        ),
        attributes: attributes.map(({ key }) => ({ key })),
        students: students.map(({ id, attributes, wishes }) => ({
          id,
          attributes,
          wishes: [...wishes]
            .sort((a, b) => a.rank - b.rank)
            .map((wish) => wish.destinationId),
        })),
        destinations: destinations.map(
          ({ id, seats, minGpa, minEnglishScore }) => ({
            id,
            seats,
            minGpa,
            minEnglishScore,
          }),
        ),
      },
    };
  }
}
