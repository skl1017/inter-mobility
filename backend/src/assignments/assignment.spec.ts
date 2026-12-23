// Integration test of the whole chain, on a data set generated with a fixed
// seed: generate students → validate → score → algorithm → stability.
import destinationsData from '../database/seed/destinations.json' with { type: 'json' };
import type { ScoringCriterion } from '../rules/scoring.js';
import { RulesValidationError } from '../rules/validation.js';
import { INITIAL_ATTRIBUTES, generateStudents } from '../students/generator.js';
import { findBlockingPairs } from './algorithms/stability.js';
import { computeAssignment } from './assignment.js';

const SEED = 42;

const destinations = destinationsData.map(({ seats }, index) => ({
  id: index + 1,
  seats,
}));

const students = generateStudents({
  seed: SEED,
  count: 1000,
  attributes: INITIAL_ATTRIBUTES,
  destinationIds: destinations.map((d) => d.id),
}).map((student, index) => ({ id: index + 1, ...student }));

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
    thresholdValue: 15,
    tieBreakRank: 3,
  },
];

function run(algorithm = 'gale-shapley') {
  return computeAssignment({
    algorithm,
    criteria,
    attributes: INITIAL_ATTRIBUTES,
    students,
    destinations,
  });
}

describe('Assignment chain', () => {
  const result = run();

  it('evaluates every student and assigns every retained one', () => {
    expect(result.evaluations).toHaveLength(1000);
    expect(result.assignment.size).toBe(1000);
  });

  it('records the rounds: every retained student proposes in round 1', () => {
    const { rounds, input } = run();
    expect(rounds[0].round).toBe(1);
    const proposers = rounds[0].proposals
      .map((p) => p.studentId)
      .sort((a, b) => a - b);
    expect(proposers).toEqual(
      input.students.map((s) => s.id).sort((a, b) => a - b),
    );
    expect(rounds[0].proposals.every((p) => p.wishRank === 1)).toBe(true);
    expect(rounds.at(-1)!.freeAfter).toBe(0);
  });

  it('gives no destination to students eliminated by a threshold', () => {
    const eliminated = result.evaluations.filter((e) => e.eliminated);

    expect(eliminated.length).toBeGreaterThan(0);
    for (const { studentId } of eliminated) {
      expect(result.assignment.get(studentId)).toBeNull();
    }
  });

  it('assigns students only to one of their wishes', () => {
    for (const student of students) {
      const destinationId = result.assignment.get(student.id);
      if (destinationId != null) {
        expect(student.wishes).toContain(destinationId);
      }
    }
  });

  it('never exceeds the seats of a destination', () => {
    const taken = new Map<number, number>();
    for (const destinationId of result.assignment.values()) {
      if (destinationId != null) {
        taken.set(destinationId, (taken.get(destinationId) ?? 0) + 1);
      }
    }
    for (const { id, seats } of destinations) {
      expect(taken.get(id) ?? 0).toBeLessThanOrEqual(seats);
    }
  });

  it('produces a stable assignment (no blocking pair)', () => {
    expect(findBlockingPairs(result.input, result.assignment)).toEqual([]);
  });

  it('produces the same assignment when run again', () => {
    expect(run()).toEqual(result);
  });

  it('stops before computing when a value is missing', () => {
    const [first, ...others] = students;
    const { gpa: _, ...incomplete } = first.attributes;

    expect(() =>
      computeAssignment({
        algorithm: 'gale-shapley',
        criteria,
        attributes: INITIAL_ATTRIBUTES,
        students: [{ ...first, attributes: incomplete }, ...others],
        destinations,
      }),
    ).toThrow(RulesValidationError);
  });
});

describe('Assignment chain with the min-cost algorithm', () => {
  const result = run('min-cost');
  const placed = (assignment: Map<number, number | null>) =>
    [...assignment.values()].filter((d) => d !== null).length;

  it('places at least as many students as Gale-Shapley, without rounds', () => {
    expect(placed(result.assignment)).toBeGreaterThanOrEqual(
      placed(run().assignment),
    );
    expect(result.rounds).toEqual([]);
  });

  it('assigns students only to one of their wishes, within the seats', () => {
    const taken = new Map<number, number>();
    for (const student of students) {
      const destinationId = result.assignment.get(student.id);
      if (destinationId != null) {
        expect(student.wishes).toContain(destinationId);
        taken.set(destinationId, (taken.get(destinationId) ?? 0) + 1);
      }
    }
    for (const { id, seats } of destinations) {
      expect(taken.get(id) ?? 0).toBeLessThanOrEqual(seats);
    }
  });

  it('produces the same assignment when run again', () => {
    expect(run('min-cost')).toEqual(result);
  });

  it('refuses an unknown algorithm', () => {
    expect(() => run('random')).toThrow('Algorithme « random » inconnu.');
  });
});
