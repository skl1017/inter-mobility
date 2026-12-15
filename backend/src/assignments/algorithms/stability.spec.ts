import {
  galeShapleyStudents,
  type Assignment,
  type MatchingInput,
} from './gale-shapley.js';
import { findBlockingPairs } from './stability.js';

// Two students want destination 10 (1 seat); student 2 is ranked first.
const input: MatchingInput = {
  students: [
    { id: 1, wishes: [10, 20] },
    { id: 2, wishes: [10, 20] },
  ],
  destinations: [
    { id: 10, seats: 1 },
    { id: 20, seats: 1 },
  ],
  ranking: [2, 1],
};

describe('findBlockingPairs', () => {
  it('finds none in a stable assignment', () => {
    const assignment: Assignment = new Map([
      [1, 20],
      [2, 10],
    ]);

    expect(findBlockingPairs(input, assignment)).toEqual([]);
  });

  it('finds a better ranked student placed below a worse one', () => {
    const assignment: Assignment = new Map([
      [1, 10],
      [2, 20],
    ]);

    expect(findBlockingPairs(input, assignment)).toEqual([
      { studentId: 2, destinationId: 10 },
    ]);
  });

  it('finds a preferred destination with a free seat', () => {
    const assignment: Assignment = new Map([
      [1, null],
      [2, 10],
    ]);

    expect(findBlockingPairs(input, assignment)).toEqual([
      { studentId: 1, destinationId: 20 },
    ]);
  });

  it('ignores destinations the student did not wish for', () => {
    const assignment: Assignment = new Map([[1, null]]);

    expect(
      findBlockingPairs(
        {
          students: [{ id: 1, wishes: [] }],
          destinations: [{ id: 10, seats: 1 }],
          ranking: [1],
        },
        assignment,
      ),
    ).toEqual([]);
  });

  it('finds none in a Gale-Shapley assignment under tension', () => {
    // 40 students, 6 destinations with 3 seats each: most wishes collide.
    const destinations = [10, 20, 30, 40, 50, 60].map((id) => ({
      id,
      seats: 3,
    }));
    const students = Array.from({ length: 40 }, (_, i) => ({
      id: i + 1,
      wishes: [0, 1, 2, 3, 4].map((k) => destinations[(i * 7 + k * 5) % 6].id),
    })).map((s) => ({ ...s, wishes: [...new Set(s.wishes)] }));
    const ranking = students
      .map((s) => s.id)
      .sort((a, b) => ((a * 13) % 41) - ((b * 13) % 41));
    const tense: MatchingInput = { students, destinations, ranking };

    expect(
      findBlockingPairs(tense, galeShapleyStudents(tense).assignment),
    ).toEqual([]);
  });
});
