import {
  compareEvaluations,
  type Evaluation,
  evaluateStudent,
  type ScoringCriterion,
} from './scoring.js';

// The configuration of docs/rules-engine.md.
const criteria: ScoringCriterion[] = [
  {
    attributeKey: 'gpa',
    weight: 0.5,
    divisor: 4,
    thresholdType: null,
    thresholdValue: null,
    tieBreakRank: 1,
  },
  {
    attributeKey: 'english_score',
    weight: 0.3,
    divisor: 990,
    thresholdType: 'minimum',
    thresholdValue: 600,
    tieBreakRank: 2,
  },
  {
    attributeKey: 'associative_life',
    weight: 0.2,
    divisor: 1,
    thresholdType: null,
    thresholdValue: null,
    tieBreakRank: 4,
  },
  {
    attributeKey: 'absences',
    weight: -0.1,
    divisor: 20,
    thresholdType: 'maximum',
    thresholdValue: 10,
    tieBreakRank: 3,
  },
];

const example = {
  gpa: 3.2,
  english_score: 750,
  associative_life: true,
  absences: 4,
};

function evaluate(id: number, values = {}): Evaluation {
  return evaluateStudent(criteria, {
    id,
    attributes: { ...example, ...values },
  });
}

function retained(id: number, values = {}) {
  const evaluation = evaluate(id, values);
  if (evaluation.eliminated) throw new Error('expected a retained student');
  return evaluation;
}

describe('evaluateStudent', () => {
  it('computes the score of the documented example', () => {
    const evaluation = retained(1);

    expect(evaluation.score).toBeCloseTo(0.807, 3);
    expect(evaluation.contributions.gpa).toBeCloseTo(0.4);
    expect(evaluation.contributions.associative_life).toBe(0.2);
  });

  it('lowers the score with a negative weight', () => {
    expect(retained(1, { absences: 8 }).score).toBeLessThan(retained(1).score);
    expect(retained(1).contributions.absences).toBeCloseTo(-0.02);
  });

  it('counts false as 0', () => {
    expect(
      retained(1, { associative_life: false }).contributions.associative_life,
    ).toBe(0);
  });

  it('eliminates below a minimum, whatever the other values', () => {
    expect(evaluate(1, { english_score: 599, gpa: 4 })).toEqual({
      studentId: 1,
      eliminated: true,
      failedThresholds: [
        {
          attributeKey: 'english_score',
          type: 'minimum',
          threshold: 600,
          value: 599,
        },
      ],
    });
  });

  it('eliminates above a maximum', () => {
    expect(evaluate(1, { absences: 11 })).toMatchObject({
      eliminated: true,
      failedThresholds: [{ attributeKey: 'absences', type: 'maximum' }],
    });
  });

  it('keeps a student exactly on the thresholds', () => {
    expect(evaluate(1, { english_score: 600, absences: 10 }).eliminated).toBe(
      false,
    );
  });

  it('keeps every failed threshold', () => {
    const evaluation = evaluate(1, { english_score: 0, absences: 20 });

    expect(evaluation.eliminated && evaluation.failedThresholds).toHaveLength(
      2,
    );
  });
});

describe('compareEvaluations', () => {
  // Simple weights so that scores tie exactly. The admin order (b, a, c)
  // differs from the declaration order.
  const tieCriteria: ScoringCriterion[] = [
    {
      attributeKey: 'a',
      weight: 1,
      divisor: 1,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 2,
    },
    {
      attributeKey: 'b',
      weight: 1,
      divisor: 1,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 1,
    },
    {
      attributeKey: 'c',
      weight: 1,
      divisor: 1,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 3,
    },
  ];

  function order(...students: [number, Record<string, number>][]) {
    return students
      .map(([id, attributes]) =>
        evaluateStudent(tieCriteria, { id, attributes }),
      )
      .filter((evaluation) => !evaluation.eliminated)
      .sort(compareEvaluations(tieCriteria))
      .map((evaluation) => evaluation.studentId);
  }

  it('ranks the highest score first', () => {
    expect(order([1, { a: 1, b: 1, c: 1 }], [2, { a: 2, b: 1, c: 1 }])).toEqual(
      [2, 1],
    );
  });

  it('breaks a tie with the first criterion of the admin order', () => {
    expect(order([1, { a: 2, b: 1, c: 0 }], [2, { a: 1, b: 2, c: 0 }])).toEqual(
      [2, 1],
    );
  });

  it('moves to the next criterion when the first is equal', () => {
    expect(order([1, { a: 1, b: 1, c: 1 }], [2, { a: 2, b: 1, c: 0 }])).toEqual(
      [2, 1],
    );
  });

  it('puts the highest id first when everything is equal', () => {
    const same = { a: 1, b: 1, c: 1 };
    expect(order([3, same], [7, same], [5, same])).toEqual([7, 5, 3]);
  });
});
