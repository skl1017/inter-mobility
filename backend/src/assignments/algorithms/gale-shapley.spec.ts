import { galeShapleyStudents, type MatchingInput } from './gale-shapley.js';

describe('galeShapleyStudents', () => {
  it('gives every student their first wish when seats allow', () => {
    const { assignment } = galeShapleyStudents({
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
  });

  it('gives the seat to the best ranked student', () => {
    const { assignment } = galeShapleyStudents({
      students: [
        { id: 1, wishes: [10, 20] },
        { id: 2, wishes: [10, 20] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
      ],
      ranking: [2, 1],
    });

    expect(assignment).toEqual(
      new Map([
        [1, 20],
        [2, 10],
      ]),
    );
  });

  it('never exceeds the seats and leaves the others unassigned', () => {
    const { assignment } = galeShapleyStudents({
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

  it('displaces a student who then gets their next wish', () => {
    // Student 1 proposes first to 10, then loses it to the better student 2.
    const { assignment } = galeShapleyStudents({
      students: [
        { id: 1, wishes: [10, 20, 30] },
        { id: 2, wishes: [20, 10] },
        { id: 3, wishes: [20, 30] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
        { id: 30, seats: 1 },
      ],
      ranking: [3, 2, 1],
    });

    expect(assignment).toEqual(
      new Map([
        [1, 30],
        [2, 10],
        [3, 20],
      ]),
    );
  });

  it('leaves a student without wishes unassigned', () => {
    const { assignment } = galeShapleyStudents({
      students: [{ id: 1, wishes: [] }],
      destinations: [{ id: 10, seats: 1 }],
      ranking: [1],
    });

    expect(assignment).toEqual(new Map([[1, null]]));
  });

  it('does not modify its input', () => {
    const input: MatchingInput = {
      students: [
        { id: 1, wishes: [10] },
        { id: 2, wishes: [10] },
      ],
      destinations: [{ id: 10, seats: 1 }],
      ranking: [2, 1],
    };
    const copy = structuredClone(input);

    galeShapleyStudents(input);

    expect(input).toEqual(copy);
  });

  it('records each round: proposals, refusals and displacements', () => {
    const { rounds } = galeShapleyStudents({
      students: [
        { id: 1, wishes: [10, 20, 30] },
        { id: 2, wishes: [20, 10] },
        { id: 3, wishes: [20, 30] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
        { id: 30, seats: 1 },
      ],
      ranking: [3, 2, 1],
    });
    expect(rounds).toEqual([
      {
        round: 1,
        proposals: [
          { studentId: 1, destinationId: 10, wishRank: 1, held: true },
          { studentId: 2, destinationId: 20, wishRank: 1, held: false },
          { studentId: 3, destinationId: 20, wishRank: 1, held: true },
        ],
        displaced: [],
        freeAfter: 1,
      },
      {
        round: 2,
        proposals: [
          { studentId: 2, destinationId: 10, wishRank: 2, held: true },
        ],
        displaced: [{ studentId: 1, destinationId: 10 }],
        freeAfter: 1,
      },
      {
        round: 3,
        proposals: [
          { studentId: 1, destinationId: 20, wishRank: 2, held: false },
        ],
        displaced: [],
        freeAfter: 1,
      },
      {
        round: 4,
        proposals: [
          { studentId: 1, destinationId: 30, wishRank: 3, held: true },
        ],
        displaced: [],
        freeAfter: 0,
      },
    ]);
  });

  it('gives the same rounds on every run', () => {
    const input: MatchingInput = {
      students: [
        { id: 1, wishes: [10, 20] },
        { id: 2, wishes: [10, 20] },
        { id: 3, wishes: [20, 10] },
      ],
      destinations: [
        { id: 10, seats: 1 },
        { id: 20, seats: 1 },
      ],
      ranking: [3, 2, 1],
    };
    expect(galeShapleyStudents(input)).toEqual(galeShapleyStudents(input));
  });

  it('records no round when nobody has a wish', () => {
    const { rounds } = galeShapleyStudents({
      students: [{ id: 1, wishes: [] }],
      destinations: [{ id: 10, seats: 1 }],
      ranking: [1],
    });
    expect(rounds).toEqual([]);
  });

  it('rejects a student missing from the ranking', () => {
    expect(() =>
      galeShapleyStudents({
        students: [{ id: 1, wishes: [10] }],
        destinations: [{ id: 10, seats: 1 }],
        ranking: [],
      }),
    ).toThrow('Étudiant 1 absent du classement.');
  });
});
