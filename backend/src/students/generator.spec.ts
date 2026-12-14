import {
  effectiveSeed,
  GeneratorError,
  INITIAL_ATTRIBUTES,
  WISHES_PER_STUDENT,
  generateAttributeValues,
  generateStudents,
  generateWishes,
} from './generator.js';

const SEED = 42;
const destinationIds = Array.from({ length: 50 }, (_, i) => i + 1);

function generate(options = {}) {
  return generateStudents({
    seed: SEED,
    count: 1000,
    attributes: INITIAL_ATTRIBUTES,
    destinationIds,
    ...options,
  });
}

describe('generateStudents', () => {
  it('generates 1000 students with every initial attribute', () => {
    const students = generate();

    expect(students).toHaveLength(1000);
    for (const student of students) {
      expect(Object.keys(student.attributes).sort()).toEqual([
        'absences',
        'associative_life',
        'english_score',
        'gpa',
      ]);
    }
  });

  it('produces identical data with the same seed', () => {
    expect(generate()).toEqual(generate());
  });

  it('produces different data with another seed', () => {
    expect(generate({ seed: SEED + 1 })).not.toEqual(generate());
  });

  it('does not change existing values when an attribute is added', () => {
    const before = generate();
    const after = generate({
      attributes: [
        { key: 'age', type: 'integer', generation: { min: 18, max: 30 } },
        ...INITIAL_ATTRIBUTES,
      ],
    });

    after.forEach((student, index) => {
      const { age, ...others } = student.attributes;
      expect(age).toBeGreaterThanOrEqual(18);
      expect(others).toEqual(before[index].attributes);
      expect(student.wishes).toEqual(before[index].wishes);
    });
  });

  it('does not depend on the order of the destination ids', () => {
    expect(generate({ destinationIds: [...destinationIds].reverse() })).toEqual(
      generate(),
    );
  });
});

describe('generateAttributeValues', () => {
  it('generates the same values alone as with the other attributes', () => {
    const absences = INITIAL_ATTRIBUTES.find((a) => a.key === 'absences')!;

    expect(generateAttributeValues(absences, 1000, SEED)).toEqual(
      generate().map((student) => student.attributes.absences),
    );
  });

  it('keeps numbers within their range, with 2 decimals', () => {
    const values = generateAttributeValues(
      { key: 'gpa', type: 'number', generation: { min: 0, max: 4 } },
      1000,
      SEED,
    ) as number[];

    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(4);
      expect(Math.round(value * 100) / 100).toBe(value);
    }
  });

  it('generates integers covering the whole range', () => {
    const values = generateAttributeValues(
      { key: 'absences', type: 'integer', generation: { min: 0, max: 20 } },
      1000,
      SEED,
    );

    expect(new Set(values)).toEqual(
      new Set(Array.from({ length: 21 }, (_, i) => i)),
    );
  });

  it('generates booleans true in about the given proportion', () => {
    const values = generateAttributeValues(
      {
        key: 'associative_life',
        type: 'boolean',
        generation: { probability: 0.3 },
      },
      1000,
      SEED,
    );
    const trueCount = values.filter((value) => value === true).length;

    expect(trueCount).toBeGreaterThan(250);
    expect(trueCount).toBeLessThan(350);
  });

  it.each([
    { type: 'number', generation: {} },
    { type: 'number', generation: { min: 5, max: 1 } },
    { type: 'integer', generation: { min: 0, max: 2.5 } },
    { type: 'boolean', generation: { probability: 1.5 } },
    { type: 'date', generation: {} },
  ])('rejects invalid generation parameters %o', (definition) => {
    expect(() =>
      generateAttributeValues({ key: 'x', ...definition } as never, 10, SEED),
    ).toThrow(GeneratorError);
  });
});

describe('generateWishes', () => {
  it('gives each student 5 distinct existing destinations', () => {
    for (const wishes of generateWishes(1000, destinationIds, SEED)) {
      expect(wishes).toHaveLength(WISHES_PER_STUDENT);
      expect(new Set(wishes).size).toBe(WISHES_PER_STUDENT);
      for (const id of wishes) expect(destinationIds).toContain(id);
    }
  });

  it('rejects fewer than 5 destinations', () => {
    expect(() => generateWishes(10, [1, 2, 3, 4, 4], SEED)).toThrow(
      'Il faut au moins 5 destinations distinctes',
    );
  });
});

describe('effectiveSeed', () => {
  it('uses the global seed when the field has no seed of its own', () => {
    expect(effectiveSeed(42, null)).toBe(42);
  });

  it('uses the own seed of the field when it has one', () => {
    expect(effectiveSeed(42, 7)).toBe(7);
  });
});
