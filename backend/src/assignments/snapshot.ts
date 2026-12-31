// Pure functions: the copy of what an assignment was computed from. The first
// run and every replay go through computeFromSnapshot, on the same copy.
import { isDeepStrictEqual } from 'node:util';
import type { Attribute } from '../rules/attribute.entity.js';
import { toScoringCriteria } from '../rules/configuration-mapping.js';
import type { ConfigurationDto } from '../rules/dto/configuration.dto.js';
import {
  type AssignmentResult,
  type AssignmentStudent,
  computeAssignment,
} from './assignment.js';
import type { AssignmentOutcome } from './summary.js';

export type SnapshotInput = {
  // Seed really used by each generated field (wishes included). Kept to know
  // where the data came from: the computation does not read them.
  seeds: Record<string, number>;
  attributes: Pick<Attribute, 'key'>[];
  students: AssignmentStudent[];
  destinations: {
    id: number;
    seats: number;
    minGpa: number;
    minEnglishScore: number;
  }[];
};

export type Snapshot = {
  // The configuration, with the algorithm really used.
  parameters: ConfigurationDto;
  input: SnapshotInput;
};

export function computeFromSnapshot(
  parameters: ConfigurationDto,
  input: SnapshotInput,
): AssignmentResult {
  return computeAssignment({
    algorithm: parameters.algorithm,
    criteria: toScoringCriteria(parameters),
    ...input,
  });
}

export type Comparison = {
  identical: boolean;
  // Students whose result differs.
  differences: number;
};

// Compares a saved outcome with a replayed one.
export function compareOutcomes(
  saved: AssignmentOutcome,
  replayed: AssignmentOutcome,
): Comparison {
  // The saved outcome went through JSON: the replayed one must too (-0
  // becomes 0, for example).
  const other = JSON.parse(JSON.stringify(replayed)) as AssignmentOutcome;
  const savedById = new Map(saved.results.map((r) => [r.studentId, r]));
  const otherById = new Map(other.results.map((r) => [r.studentId, r]));
  const ids = new Set([...savedById.keys(), ...otherById.keys()]);
  const differences = [...ids].filter(
    (id) => !isDeepStrictEqual(savedById.get(id), otherById.get(id)),
  ).length;
  return {
    identical:
      differences === 0 &&
      isDeepStrictEqual(saved.statistics, other.statistics) &&
      isDeepStrictEqual(saved.rounds, other.rounds),
    differences,
  };
}
