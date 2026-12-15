import type { Round } from './algorithms/gale-shapley.js';
import type { AssignmentResult } from './assignment.js';
import { summarize } from './summary.js';

// Rounds matching the default assignment of `result()`.
const ROUNDS: Round[] = [
  {
    round: 1,
    proposals: [
      { studentId: 1, destinationId: 10, wishRank: 1, held: true },
      { studentId: 2, destinationId: 10, wishRank: 1, held: false },
      { studentId: 3, destinationId: 10, wishRank: 1, held: false },
    ],
    displaced: [],
    freeAfter: 1,
  },
  {
    round: 2,
    proposals: [{ studentId: 2, destinationId: 20, wishRank: 2, held: true }],
    displaced: [],
    freeAfter: 0,
  },
];

// Two destinations with one seat each; student 4 is eliminated by a
// threshold, student 3 is retained but finds no seat.
function result(
  assignment: [number, number | null][],
  rounds: Round[] = ROUNDS,
): AssignmentResult {
  return {
    evaluations: [
      { studentId: 1, eliminated: false, score: 0.9, contributions: {} },
      { studentId: 2, eliminated: false, score: 0.5, contributions: {} },
      { studentId: 3, eliminated: false, score: 0.1, contributions: {} },
      { studentId: 4, eliminated: true, failedThresholds: [] },
    ],
    input: {
      students: [
        { id: 1, wishes: [10, 20] },
        { id: 2, wishes: [10, 20] },
        { id: 3, wishes: [10] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
      ],
      ranking: [1, 2, 3],
    },
    assignment: new Map(assignment),
    rounds,
  };
}

describe('summarize', () => {
  it('gives each student their destination and the rank of that wish', () => {
    const { results } = summarize(
      result([
        [1, 10],
        [2, 20],
        [3, null],
        [4, null],
      ]),
    );

    expect(results).toEqual([
      {
        studentId: 1,
        eliminated: false,
        score: 0.9,
        destinationId: 10,
        wishRank: 1,
        steps: [{ round: 1, destinationId: 10, wishRank: 1, event: 'held' }],
      },
      {
        studentId: 2,
        eliminated: false,
        score: 0.5,
        destinationId: 20,
        wishRank: 2,
        steps: [
          { round: 1, destinationId: 10, wishRank: 1, event: 'refused' },
          { round: 2, destinationId: 20, wishRank: 2, event: 'held' },
        ],
      },
      {
        studentId: 3,
        eliminated: false,
        score: 0.1,
        destinationId: null,
        wishRank: null,
        steps: [{ round: 1, destinationId: 10, wishRank: 1, event: 'refused' }],
      },
      {
        studentId: 4,
        eliminated: true,
        score: null,
        destinationId: null,
        wishRank: null,
        steps: [],
      },
    ]);
  });

  it('counts assigned, eliminated and unassigned students, by wish rank', () => {
    const { statistics } = summarize(
      result([
        [1, 10],
        [2, 20],
        [3, null],
        [4, null],
      ]),
    );

    expect(statistics).toEqual({
      studentCount: 4,
      assignedCount: 2,
      eliminatedCount: 1,
      unassignedCount: 1,
      wishRankCounts: [1, 1, 0, 0, 0],
      blockingPairs: 0,
    });
  });

  it('reports the blocking pairs of an unstable assignment', () => {
    // Student 1 is ranked first and prefers 10, which holds student 2.
    const { statistics } = summarize(
      result([
        [1, 20],
        [2, 10],
        [3, null],
        [4, null],
      ]),
    );

    expect(statistics.blockingPairs).toBe(1);
  });

  it('summarizes each round', () => {
    const { rounds } = summarize(
      result([
        [1, 10],
        [2, 20],
        [3, null],
        [4, null],
      ]),
    );

    expect(rounds).toEqual([
      {
        round: 1,
        proposals: 3,
        held: 1,
        refused: 2,
        displaced: 0,
        freeAfter: 1,
      },
      {
        round: 2,
        proposals: 1,
        held: 1,
        refused: 0,
        displaced: 0,
        freeAfter: 0,
      },
    ]);
  });

  it('records a displacement in the steps of the displaced student', () => {
    const { results } = summarize(
      result(
        [
          [1, null],
          [2, 10],
          [3, null],
          [4, null],
        ],
        [
          {
            round: 1,
            proposals: [
              { studentId: 1, destinationId: 10, wishRank: 1, held: true },
            ],
            displaced: [],
            freeAfter: 0,
          },
          {
            round: 2,
            proposals: [
              { studentId: 2, destinationId: 10, wishRank: 1, held: true },
            ],
            displaced: [{ studentId: 1, destinationId: 10 }],
            freeAfter: 1,
          },
        ],
      ),
    );

    expect(results.find((r) => r.studentId === 1)!.steps).toEqual([
      { round: 1, destinationId: 10, wishRank: 1, event: 'held' },
      { round: 2, destinationId: 10, wishRank: null, event: 'displaced' },
    ]);
  });
});
