// Pure function: an assignment result in, what the admin reads out.
import { WISHES_PER_STUDENT } from '../students/generator.js';
import { findBlockingPairs } from './algorithms/stability.js';
import type { AssignmentResult } from './assignment.js';

// One step of a student's path, round by round.
export type StudentStep = {
  round: number;
  destinationId: number;
  // Rank of the proposed wish; null for a displacement (no proposal then).
  wishRank: number | null;
  event: 'held' | 'refused' | 'displaced';
};

export type StudentOutcome = {
  studentId: number;
  // Eliminated by a threshold before the assignment.
  eliminated: boolean;
  // null when eliminated.
  score: number | null;
  destinationId: number | null;
  // Rank of the obtained wish (1 = favourite), null without a destination.
  wishRank: number | null;
  // Path of the student, by round. Empty when eliminated by a threshold.
  steps: StudentStep[];
};

// What happened in one round, as counts.
export type RoundSummary = {
  round: number;
  proposals: number;
  // Proposals kept at the end of the round.
  held: number;
  refused: number;
  displaced: number;
  // Students without a seat who still have a wish left, after the round.
  freeAfter: number;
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

export type AssignmentOutcome = {
  statistics: AssignmentStatistics;
  rounds: RoundSummary[];
  results: StudentOutcome[];
};

export function summarize({
  evaluations,
  input,
  assignment,
  rounds,
}: AssignmentResult): AssignmentOutcome {
  const wishes = new Map(input.students.map((s) => [s.id, s.wishes]));

  // Steps of each student, in round order (rounds are visited in order).
  const stepsByStudent = new Map<number, StudentStep[]>();
  const addStep = (studentId: number, step: StudentStep) => {
    stepsByStudent.set(studentId, [
      ...(stepsByStudent.get(studentId) ?? []),
      step,
    ]);
  };
  for (const round of rounds) {
    for (const proposal of round.proposals) {
      addStep(proposal.studentId, {
        round: round.round,
        destinationId: proposal.destinationId,
        wishRank: proposal.wishRank,
        event: proposal.held ? 'held' : 'refused',
      });
    }
    for (const displacement of round.displaced) {
      addStep(displacement.studentId, {
        round: round.round,
        destinationId: displacement.destinationId,
        wishRank: null,
        event: 'displaced',
      });
    }
  }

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
      steps: stepsByStudent.get(evaluation.studentId) ?? [],
    };
  });

  const roundSummaries: RoundSummary[] = rounds.map((round) => {
    const held = round.proposals.filter((p) => p.held).length;
    return {
      round: round.round,
      proposals: round.proposals.length,
      held,
      refused: round.proposals.length - held,
      displaced: round.displaced.length,
      freeAfter: round.freeAfter,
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
    rounds: roundSummaries,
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
