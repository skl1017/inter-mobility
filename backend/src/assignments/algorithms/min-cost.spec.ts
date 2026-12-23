import type { Assignment, MatchingInput } from './gale-shapley.js';
import { minCostAssignment } from './min-cost.js';

// Sum of the wish ranks of the placed students.
function totalCost(input: MatchingInput, assignment: Assignment): number {
  let total = 0;
  for (const { id, wishes } of input.students) {
    const destinationId = assignment.get(id);
    if (destinationId != null) total += wishes.indexOf(destinationId) + 1;
  }
  return total;
}

// Every possible assignment of a small input: each student gets one of their
// wishes or nothing, within the seats.
function allAssignments(input: MatchingInput): Assignment[] {
  const seats = new Map(input.destinations.map((d) => [d.id, d.seats]));
  const found: Assignment[] = [];
  const visit = (index: number, current: Assignment) => {
    if (index === input.students.length) {
      found.push(new Map(current));
      return;
    }
    const { id, wishes } = input.students[index];
    visit(index + 1, new Map(current).set(id, null));
    for (const destinationId of wishes) {
      const taken = [...current.values()].filter(
        (d) => d === destinationId,
      ).length;
      if (taken < seats.get(destinationId)!) {
        visit(index + 1, new Map(current).set(id, destinationId));
      }
    }
  };
  visit(0, new Map());
  return found;
}

const placedIds = (assignment: Assignment) =>
  [...assignment]
    .filter(([, d]) => d !== null)
    .map(([id]) => id)
    .sort((a, b) => a - b);

// Small inputs built from a fixed seed: 5 students, 3 destinations.
function smallInputs(): MatchingInput[] {
  let state = 7;
  const next = (max: number) => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state % max;
  };
  return Array.from({ length: 40 }, () => {
    const destinationIds = [10, 20, 30];
    const students = [1, 2, 3, 4, 5].map((id) => {
      const shuffled = [...destinationIds].sort(() => next(3) - 1);
      return { id, wishes: shuffled.slice(0, 1 + next(3)) };
    });
    const ranking = [1, 2, 3, 4, 5].sort(() => next(3) - 1);
    return {
      students,
      destinations: destinationIds.map((id) => ({ id, seats: 1 + next(2) })),
      ranking,
    };
  });
}

describe('minCostAssignment', () => {
  it('gives every student their first wish when seats allow', () => {
    const { assignment, rounds } = minCostAssignment({
      students: [
        { id: 1, wishes: [10, 20] },
        { id: 2, wishes: [20, 10] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
      ],
      ranking: [1, 2],
    });

    expect(assignment).toEqual(
      new Map([
        [1, 10],
        [2, 20],
      ]),
    );
    expect(rounds).toEqual([]);
  });

  it('moves a placed student to another wish to place one more student', () => {
    // Gale-Shapley gives 10 to student 1 and nothing to student 2.
    const { assignment } = minCostAssignment({
      students: [
        { id: 1, wishes: [10, 20] },
        { id: 2, wishes: [10] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
      ],
      ranking: [1, 2],
    });

    expect(assignment).toEqual(
      new Map([
        [1, 20],
        [2, 10],
      ]),
    );
  });

  it('places the best ranked students when seats are short', () => {
    const { assignment } = minCostAssignment({
      students: [1, 2, 3, 4].map((id) => ({ id, wishes: [10] })),
      destinations: [{ id: 10, seats: 2 }],
      ranking: [3, 1, 4, 2],
    });

    expect(assignment).toEqual(
      new Map([
        [1, 10],
        [2, null],
        [3, 10],
        [4, null],
      ]),
    );
  });

  it('moves a placed student when it lowers the total of wish ranks', () => {
    // Gale-Shapley gives wish 3 to student 3: total 1 + 1 + 3 = 5. Moving
    // student 1 to wish 2 frees wish 1 of student 3: total 2 + 1 + 1 = 4.
    const input: MatchingInput = {
      students: [
        { id: 1, wishes: [10, 20] },
        { id: 2, wishes: [30] },
        { id: 3, wishes: [10, 30, 40] },
      ],
      destinations: [10, 20, 30, 40].map((id) => ({ id, seats: 1 })),
      ranking: [1, 2, 3],
    };
    const { assignment } = minCostAssignment(input);

    expect(assignment).toEqual(
      new Map([
        [1, 20],
        [2, 30],
        [3, 10],
      ]),
    );
    expect(totalCost(input, assignment)).toBe(4);
  });

  it('places as many students as possible, at the lowest total rank', () => {
    for (const input of smallInputs()) {
      const { assignment } = minCostAssignment(input);
      const candidates = allAssignments(input);
      const most = Math.max(...candidates.map((a) => placedIds(a).length));
      const placed = placedIds(assignment);
      const sameStudents = candidates.filter(
        (a) => placedIds(a).join() === placed.join(),
      );
      const lowest = Math.min(...sameStudents.map((a) => totalCost(input, a)));

      expect(placed).toHaveLength(most);
      expect(totalCost(input, assignment)).toBe(lowest);
    }
  });

  it('gives the same assignment when run again', () => {
    for (const input of smallInputs()) {
      expect(minCostAssignment(input)).toEqual(minCostAssignment(input));
    }
  });

  it('refuses a student missing from the ranking', () => {
    expect(() =>
      minCostAssignment({
        students: [{ id: 1, wishes: [10] }],
        destinations: [{ id: 10, seats: 1 }],
        ranking: [],
      }),
    ).toThrow('Étudiant 1 absent du classement.');
  });
});
