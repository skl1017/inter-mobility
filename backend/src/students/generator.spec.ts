import {
  effectiveSeed,
  GeneratorError,
  INITIAL_ATTRIBUTES,
  WISHES_PER_STUDENT,
  generateAttributeValues,
  generateStudents,
  generateWishes,
  regenerateStudents,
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

describe('regenerateStudents', () => {
  const current = generateStudents({
    seed: 1,
    count: 50,
    attributes: INITIAL_ATTRIBUTES,
    destinationIds,
  });
  const base = {
    attributes: INITIAL_ATTRIBUTES.map((attribute) => ({
      ...attribute,
      seed: null,
    })),
    current: current.map(({ attributes }) => attributes),
    seed: 7,
    wishesSeed: null,
    destinationIds,
  };

  it('regenerating everything with a seed equals a new generation with it', () => {
    const { attributes, wishes } = regenerateStudents({
      ...base,
      targets: [...INITIAL_ATTRIBUTES.map(({ key }) => key), 'wishes'],
    });

    const fresh = generateStudents({
      seed: 7,
      count: 50,
      attributes: INITIAL_ATTRIBUTES,
      destinationIds,
    });
    expect(attributes).toEqual(fresh.map(({ attributes }) => attributes));
    expect(wishes).toEqual(fresh.map(({ wishes }) => wishes));
  });

  it('regenerates only the targeted fields and keeps the wishes', () => {
    const { attributes, wishes } = regenerateStudents({
      ...base,
      targets: ['gpa'],
    });

    expect(wishes).toBeNull();
    expect(attributes.map((s) => s.gpa)).not.toEqual(
      base.current.map((s) => s.gpa),
    );
    attributes.forEach((student, index) => {
      expect(student.english_score).toBe(base.current[index].english_score);
      expect(student.absences).toBe(base.current[index].absences);
    });
  });

  it('uses the own seed of a field, and the same one gives the same values', () => {
    const own = regenerateStudents({
      ...base,
      attributes: base.attributes.map((attribute) =>
        attribute.key === 'gpa' ? { ...attribute, seed: 5 } : attribute,
      ),
      targets: ['gpa'],
    });
    const sameAgain = regenerateStudents({
      ...base,
      attributes: base.attributes.map((attribute) =>
        attribute.key === 'gpa' ? { ...attribute, seed: 5 } : attribute,
      ),
      targets: ['gpa'],
    });
    const global = regenerateStudents({ ...base, targets: ['gpa'] });

    expect(own.attributes).toEqual(sameAgain.attributes);
    expect(own.attributes.map((s) => s.gpa)).not.toEqual(
      global.attributes.map((s) => s.gpa),
    );
  });

  it('regenerates the wishes with their own seed', () => {
    const { wishes } = regenerateStudents({
      ...base,
      wishesSeed: 9,
      targets: ['wishes'],
    });

    expect(wishes).toEqual(generateWishes(50, destinationIds, 9));
  });

  it('refuses an unknown target and does not touch the input', () => {
    const before = structuredClone(base.current);

    expect(() =>
      regenerateStudents({ ...base, targets: ['gpa', 'langue'] }),
    ).toThrow(GeneratorError);
    expect(base.current).toEqual(before);
  });
});
