// Pure function: the whole assignment chain, from validated rules to the
// final assignment, with no database access.
import type { Attribute } from '../rules/attribute.entity.js';
import {
  compareEvaluations,
  evaluateStudent,
  type Evaluation,
  type ScoringCriterion,
} from '../rules/scoring.js';
import {
  validateConfiguration,
  validateStudents,
} from '../rules/validation.js';
import type { StudentAttributes } from '../students/student.entity.js';
import {
  type Assignment,
  galeShapleyStudents,
  type MatchingInput,
  type Place,
  type Round,
} from './algorithms/gale-shapley.js';

export type AssignmentStudent = {
  id: number;
  attributes: StudentAttributes;
  // Destination ids, favourite first.
  wishes: number[];
};

export type AssignmentResult = {
  evaluations: Evaluation[];
  // What the algorithm received: kept to check stability and explain results.
  input: MatchingInput;
  assignment: Assignment;
  // What happened at each round of the algorithm: explains each result.
  rounds: Round[];
};

export function computeAssignment(data: {
  criteria: ScoringCriterion[];
  attributes: Pick<Attribute, 'key'>[];
  students: AssignmentStudent[];
  destinations: Place[];
}): AssignmentResult {
  const { criteria, attributes, students, destinations } = data;
  validateConfiguration(criteria, attributes);
  validateStudents(criteria, students);

  const evaluations = students.map((student) =>
    evaluateStudent(criteria, student),
  );
  const retained = evaluations
    .filter((evaluation) => !evaluation.eliminated)
    .sort(compareEvaluations(criteria));
  const retainedIds = new Set(retained.map((e) => e.studentId));

  const input: MatchingInput = {
    // Students eliminated by a threshold take part in no destination.
    students: students
      .filter((student) => retainedIds.has(student.id))
      .map(({ id, wishes }) => ({ id, wishes })),
    destinations,
    ranking: retained.map((evaluation) => evaluation.studentId),
  };
  const { assignment, rounds } = galeShapleyStudents(input);
  for (const { id } of students) {
    if (!retainedIds.has(id)) assignment.set(id, null);
  }

  return { evaluations, input, assignment, rounds };
}
