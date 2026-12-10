import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import { Attribute } from '../rules/attribute.entity.js';
import { Configuration } from '../rules/configuration.entity.js';
import { Student } from '../students/student.entity.js';
import { type AssignmentResult, computeAssignment } from './assignment.js';

@Injectable()
export class AssignmentsService {
  constructor(private readonly dataSource: DataSource) {}

  // Loads the data from the database; the computation is done in memory by
  // computeAssignment.
  async run(configurationId: number): Promise<AssignmentResult> {
    const configuration = await this.dataSource
      .getRepository(Configuration)
      .findOneOrFail({
        where: { id: configurationId },
        relations: { criteria: true },
      });
    if (configuration.algorithm !== 'gale-shapley') {
      throw new Error(
        `Algorithme « ${configuration.algorithm} » inconnu. Choisissez « gale-shapley ».`,
      );
    }
    const attributes = await this.dataSource.getRepository(Attribute).find();
    const students = await this.dataSource.getRepository(Student).find({
      relations: { wishes: true },
      order: { id: 'ASC' },
    });
    const destinations = await this.dataSource
      .getRepository(Destination)
      .find({ order: { id: 'ASC' } });

    return computeAssignment({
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
