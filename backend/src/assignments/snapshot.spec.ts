import destinationsData from '../database/seed/destinations.json' with { type: 'json' };
import type { ConfigurationDto } from '../rules/dto/configuration.dto.js';
import { INITIAL_ATTRIBUTES, generateStudents } from '../students/generator.js';
import { ALGORITHMS } from './assignment.js';
import {
  compareOutcomes,
  computeFromSnapshot,
  type Snapshot,
} from './snapshot.js';
import { type AssignmentOutcome, summarize } from './summary.js';

const destinations = destinationsData.map(
  ({ seats, minGpa, minEnglishScore }, index) => ({
    id: index + 1,
    seats,
    minGpa,
    minEnglishScore,
  }),
);

const parameters: ConfigurationDto = {
  name: 'Test',
  algorithm: 'gale-shapley',
  criteria: [
    { attribute: 'gpa', weight: 0.5, divisor: 4 },
    {
      attribute: 'english_score',
      weight: 0.3,
      divisor: 990,
      threshold: { type: 'minimum', value: 300 },
    },
    { attribute: 'absences', weight: -0.1, divisor: 20 },
  ],
  tieBreakOrder: ['absences', 'gpa', 'english_score'],
};

const input: Snapshot['input'] = {
  seeds: { gpa: 42 },
  attributes: INITIAL_ATTRIBUTES.map(({ key }) => ({ key })),
  students: generateStudents({
    seed: 42,
    count: 1000,
    attributes: INITIAL_ATTRIBUTES,
    destinationIds: destinations.map(({ id }) => id),
  }).map((student, index) => ({ id: index + 1, ...student })),
  destinations,
};

const throughJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('Snapshot of an assignment', () => {
  it.each(Object.keys(ALGORITHMS))(
    'replays 1 000 students identically from the saved copy (%s)',
    (algorithm) => {
      const chosen = { ...parameters, algorithm };
      const saved = throughJson(summarize(computeFromSnapshot(chosen, input)));
      const replayed = summarize(
        computeFromSnapshot(throughJson(chosen), throughJson(input)),
      );

      expect(compareOutcomes(saved, replayed)).toEqual({
        identical: true,
        differences: 0,
      });
    },
  );

  describe('comparison', () => {
    const outcome = summarize(computeFromSnapshot(parameters, input));

    it('counts the students whose result differs', () => {
      const saved: AssignmentOutcome = throughJson(outcome);
      saved.results[0].destinationId = -1;
      saved.results[1].score = 99;

      expect(compareOutcomes(saved, outcome)).toEqual({
        identical: false,
        differences: 2,
      });
    });

    it('counts a student missing from one side', () => {
      const saved: AssignmentOutcome = throughJson(outcome);
      saved.results.pop();

      expect(compareOutcomes(saved, outcome)).toEqual({
        identical: false,
        differences: 1,
      });
    });

    it('is not identical when only the statistics differ', () => {
      const saved: AssignmentOutcome = throughJson(outcome);
      saved.statistics.blockingPairs += 1;

      expect(compareOutcomes(saved, outcome)).toEqual({
        identical: false,
        differences: 0,
      });
    });
  });
});
