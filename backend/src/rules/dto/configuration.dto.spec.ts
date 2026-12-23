import { BadRequestException } from '@nestjs/common';
import {
  type ConfigurationDto,
  type FieldError,
  parseConfigurationDto,
  parseCriterionUpdateDto,
} from './configuration.dto.js';

const valid: ConfigurationDto = {
  name: 'Configuration 2027',
  algorithm: 'gale-shapley',
  criteria: [
    { attribute: 'gpa', weight: 0.5, divisor: 4 },
    {
      attribute: 'english_score',
      weight: 0.3,
      divisor: 990,
      threshold: { type: 'minimum', value: 600 },
    },
  ],
  tieBreakOrder: ['english_score', 'gpa'],
};

// Fields named by the 400 error thrown by `parse`.
function errorFields(parse: () => unknown): string[] {
  try {
    parse();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      errors: FieldError[];
    };
    return body.errors.map((fieldError) => fieldError.field);
  }
  throw new Error('No error thrown');
}

describe('parseConfigurationDto', () => {
  it('accepts a complete configuration and trims its name', () => {
    expect(parseConfigurationDto({ ...valid, name: '  Test  ' })).toEqual({
      ...valid,
      name: 'Test',
    });
  });

  it('accepts each available algorithm', () => {
    for (const algorithm of ['gale-shapley', 'min-cost']) {
      expect(parseConfigurationDto({ ...valid, algorithm }).algorithm).toBe(
        algorithm,
      );
    }
  });

  it('names every invalid field', () => {
    expect(
      errorFields(() =>
        parseConfigurationDto({
          name: ' ',
          algorithm: 'random',
          criteria: [
            { attribute: 'gpa', weight: '0.5', divisor: 0 },
            {
              attribute: 'absences',
              weight: -0.1,
              divisor: 20,
              threshold: { type: 'max', value: 10 },
            },
          ],
          tieBreakOrder: ['gpa', 'absences'],
        }),
      ),
    ).toEqual([
      'name',
      'algorithm',
      'criteria[0].weight',
      'criteria[0].divisor',
      'criteria[1].threshold',
    ]);
  });

  it('refuses an empty body and a configuration without criteria', () => {
    expect(errorFields(() => parseConfigurationDto(undefined))).toEqual([
      'name',
      'algorithm',
      'criteria',
      'tieBreakOrder',
    ]);
    expect(
      errorFields(() =>
        parseConfigurationDto({ ...valid, criteria: [], tieBreakOrder: [] }),
      ),
    ).toEqual(['criteria']);
  });

  it('refuses an attribute used by two criteria', () => {
    expect(
      errorFields(() =>
        parseConfigurationDto({
          ...valid,
          criteria: [valid.criteria[0], valid.criteria[0]],
          tieBreakOrder: ['gpa'],
        }),
      ),
    ).toEqual(['criteria[1].attribute', 'tieBreakOrder']);
  });

  it.each([
    ['missing an attribute', ['gpa']],
    ['naming another attribute', ['gpa', 'absences']],
    ['repeating an attribute', ['gpa', 'gpa', 'english_score']],
  ])('refuses a tie-break order %s', (_, tieBreakOrder) => {
    expect(
      errorFields(() => parseConfigurationDto({ ...valid, tieBreakOrder })),
    ).toEqual(['tieBreakOrder']);
  });
});

describe('parseCriterionUpdateDto', () => {
  it('keeps only the given fields', () => {
    expect(parseCriterionUpdateDto({ weight: 0.8, other: 1 })).toEqual({
      weight: 0.8,
      divisor: undefined,
      threshold: undefined,
    });
  });

  it('accepts null to remove the threshold', () => {
    expect(parseCriterionUpdateDto({ threshold: null }).threshold).toBeNull();
  });

  it('refuses an empty update and invalid values', () => {
    expect(errorFields(() => parseCriterionUpdateDto({}))).toEqual(['weight']);
    expect(
      errorFields(() =>
        parseCriterionUpdateDto({
          weight: null,
          divisor: -1,
          threshold: { type: 'minimum' },
        }),
      ),
    ).toEqual(['weight', 'divisor', 'threshold']);
  });
});
