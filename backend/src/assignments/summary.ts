// Pure function: an assignment result in, what the admin reads out.
import { WISHES_PER_STUDENT } from '../students/generator.js';
import { findBlockingPairs } from './algorithms/stability.js';
import type { AssignmentResult } from './assignment.js';

export type StudentOutcome = {
  studentId: number;
  // Eliminated by a threshold before the assignment.
  eliminated: boolean;
  // null when eliminated.
  score: number | null;
  destinationId: number | null;
  // Rank of the obtained wish (1 = favourite), null without a destination.
  wishRank: number | null;
};

export type AssignmentStatistics = {
  studentCount: number;
  assignedCount: number;
  eliminatedCount: number;
  // Retained by the thresholds but left without a place.
  unassignedCount: number;
  // wishRankCounts[0]: students who got their wish 1, and so on.
  wishRankCounts: number[];
  // 0 when the assignment is stable.
  blockingPairs: number;
};

export function summarize({
  evaluations,
  input,
  assignment,
}: AssignmentResult): {
  statistics: AssignmentStatistics;
  results: StudentOutcome[];
} {
  const wishes = new Map(input.students.map((s) => [s.id, s.wishes]));

  const results = evaluations.map((evaluation): StudentOutcome => {
    const destinationId = assignment.get(evaluation.studentId) ?? null;
    const rank =
      destinationId === null
        ? null
        : wishes.get(evaluation.studentId)!.indexOf(destinationId) + 1;
    return {
      studentId: evaluation.studentId,
      eliminated: evaluation.eliminated,
      score: evaluation.eliminated ? null : evaluation.score,
      destinationId,
      wishRank: rank,
    };
  });

  const wishRankCounts: number[] = Array.from(
    { length: WISHES_PER_STUDENT },
    () => 0,
  );
  for (const { wishRank } of results) {
    if (wishRank !== null) wishRankCounts[wishRank - 1] += 1;
  }
  const count = (keep: (outcome: StudentOutcome) => boolean) =>
    results.filter(keep).length;

  return {
    statistics: {
      studentCount: results.length,
      assignedCount: count((o) => o.destinationId !== null),
      eliminatedCount: count((o) => o.eliminated),
      unassignedCount: count((o) => !o.eliminated && o.destinationId === null),
      wishRankCounts,
      blockingPairs: findBlockingPairs(input, assignment).length,
    },
    results,
  };
}
