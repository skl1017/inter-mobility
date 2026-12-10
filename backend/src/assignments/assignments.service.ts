import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import { Attribute } from '../rules/attribute.entity.js';
import { Configuration } from '../rules/configuration.entity.js';
import {
  compareEvaluations,
  evaluateStudent,
  type Evaluation,
} from '../rules/scoring.js';
import {
  validateConfiguration,
  validateStudents,
} from '../rules/validation.js';
import { Student } from '../students/student.entity.js';
import {
  type Assignment,
  galeShapleyStudents,
} from './algorithms/gale-shapley.js';

export type AssignmentResult = {
  evaluations: Evaluation[];
  assignment: Assignment;
};

@Injectable()
export class AssignmentsService {
  constructor(private readonly dataSource: DataSource) {}

  // Loads the data, validates it, scores the students and assigns them.
  // The computation itself happens in memory, in pure functions.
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
    const { criteria } = configuration;
    const attributes = await this.dataSource.getRepository(Attribute).find();
    const students = await this.dataSource.getRepository(Student).find({
      relations: { wishes: true },
      order: { id: 'ASC' },
    });
    const destinations = await this.dataSource
      .getRepository(Destination)
      .find({ order: { id: 'ASC' } });

    validateConfiguration(criteria, attributes);
    validateStudents(criteria, students);

    const evaluations = students.map((student) =>
      evaluateStudent(criteria, student),
    );
    const retained = evaluations
      .filter((evaluation) => !evaluation.eliminated)
      .sort(compareEvaluations(criteria));
    const retainedIds = new Set(retained.map((e) => e.studentId));

    const assignment = galeShapleyStudents({
      // Students eliminated by a threshold take part in no destination.
      students: students
        .filter((student) => retainedIds.has(student.id))
        .map((student) => ({
          id: student.id,
          wishes: [...student.wishes]
            .sort((a, b) => a.rank - b.rank)
            .map((wish) => wish.destinationId),
        })),
      destinations,
      ranking: retained.map((evaluation) => evaluation.studentId),
    });
    for (const id of students.map((student) => student.id)) {
      if (!retainedIds.has(id)) assignment.set(id, null);
    }

    return { evaluations, assignment };
  }
}
