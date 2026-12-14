// Pure functions: seed in, student data out, no database access.
import type { Attribute } from '../rules/attribute.entity.js';
import type { StudentAttributes } from './student.entity.js';

export const WISHES_PER_STUDENT = 5;

// Target name of the wishes, next to the attribute keys.
export const WISHES_TARGET = 'wishes';

type AttributeDefinition = Pick<Attribute, 'key' | 'type' | 'generation'>;

// Attributes generated at the start (see docs/data.md).
export const INITIAL_ATTRIBUTES: Pick<
  Attribute,
  'key' | 'name' | 'type' | 'generation'
>[] = [
  {
    key: 'gpa',
    name: 'Moyenne générale (GPA)',
    type: 'number',
    generation: { min: 0, max: 4 },
  },
  {
    key: 'english_score',
    name: "Score d'anglais",
    type: 'integer',
    generation: { min: 0, max: 990 },
  },
  {
    key: 'associative_life',
    name: 'Engagement associatif',
    type: 'boolean',
    generation: { probability: 0.3 },
  },
  {
    key: 'absences',
    name: "Nombre d'absences",
    type: 'integer',
    generation: { min: 0, max: 20 },
  },
];

// Seed really used by a field: its own seed, or the global one.
export function effectiveSeed(
  globalSeed: number,
  ownSeed: number | null,
): number {
  return ownSeed ?? globalSeed;
}

export class GeneratorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeneratorError';
  }
}

// Turns a text into a 32-bit number (FNV-1a hash).
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Seeded pseudo-random generator (mulberry32): numbers in [0, 1).
// Math.random() cannot be seeded, so it would not be reproducible.
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Each attribute draws from its own sequence, derived from the global seed
// and its key: adding an attribute never shifts the values of the others.
function randomFor(seed: number, key: string): () => number {
  return createRandom(hash(`${seed}:${key}`));
}

function range(attribute: AttributeDefinition): { min: number; max: number } {
  const { min, max } = attribute.generation;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
    throw new GeneratorError(
      `Attribut « ${attribute.key} » : indiquez un minimum et un maximum, le minimum ne dépassant pas le maximum.`,
    );
  }
  if (
    attribute.type === 'integer' &&
    !(Number.isInteger(min) && Number.isInteger(max))
  ) {
    throw new GeneratorError(
      `Attribut « ${attribute.key} » : le minimum et le maximum d'un entier doivent être entiers.`,
    );
  }
  return { min, max };
}

function probability(attribute: AttributeDefinition): number {
  const { probability } = attribute.generation;
  if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
    throw new GeneratorError(
      `Attribut « ${attribute.key} » : la probabilité doit être comprise entre 0 et 1.`,
    );
  }
  return probability;
}

function valueGenerator(
  attribute: AttributeDefinition,
): (random: () => number) => number | boolean {
  switch (attribute.type) {
    case 'number': {
      const { min, max } = range(attribute);
      // Rounded to 2 decimals, like a GPA of 3.27.
      return (random) => Math.round((min + random() * (max - min)) * 100) / 100;
    }
    case 'integer': {
      const { min, max } = range(attribute);
      return (random) => min + Math.floor(random() * (max - min + 1));
    }
    case 'boolean': {
      const p = probability(attribute);
      return (random) => random() < p;
    }
    default:
      throw new GeneratorError(
        `Attribut « ${attribute.key} » : type « ${String(attribute.type)} » inconnu.`,
      );
  }
}

// One value per student, in student order. Used alone to generate a new
// attribute for existing students.
export function generateAttributeValues(
  attribute: AttributeDefinition,
  studentCount: number,
  seed: number,
): (number | boolean)[] {
  const nextValue = valueGenerator(attribute);
  const random = randomFor(seed, `attribute:${attribute.key}`);
  return Array.from({ length: studentCount }, () => nextValue(random));
}

// Five distinct destination ids per student, favourite first.
export function generateWishes(
  studentCount: number,
  destinationIds: number[],
  seed: number,
): number[][] {
  if (new Set(destinationIds).size < WISHES_PER_STUDENT) {
    throw new GeneratorError(
      `Il faut au moins ${WISHES_PER_STUDENT} destinations distinctes pour générer les vœux.`,
    );
  }
  // Sorted so the result does not depend on the order the ids were read in.
  const ids = [...new Set(destinationIds)].sort((a, b) => a - b);
  const random = randomFor(seed, 'wishes');

  return Array.from({ length: studentCount }, () => {
    // Partial Fisher-Yates shuffle: draws 5 ids without repetition.
    const pool = [...ids];
    for (let i = 0; i < WISHES_PER_STUDENT; i++) {
      const j = i + Math.floor(random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, WISHES_PER_STUDENT);
  });
}

export type GeneratedStudent = {
  attributes: StudentAttributes;
  wishes: number[];
};

export function generateStudents(options: {
  seed: number;
  count: number;
  attributes: AttributeDefinition[];
  destinationIds: number[];
}): GeneratedStudent[] {
  const { seed, count, attributes, destinationIds } = options;
  const wishes = generateWishes(count, destinationIds, seed);
  const values = attributes.map((attribute) => ({
    key: attribute.key,
    values: generateAttributeValues(attribute, count, seed),
  }));

  return wishes.map((studentWishes, index) => ({
    attributes: Object.fromEntries(
      values.map(({ key, values }) => [key, values[index]]),
    ),
    wishes: studentWishes,
  }));
}

// Rebuilds the generated values of the targeted fields, in student order.
// Everything else is kept as it is; the inputs are not modified.
export function regenerateStudents(options: {
  attributes: (AttributeDefinition & { seed: number | null })[];
  current: StudentAttributes[];
  seed: number;
  wishesSeed: number | null;
  destinationIds: number[];
  targets: string[];
}): { attributes: StudentAttributes[]; wishes: number[][] | null } {
  const { attributes, current, seed, wishesSeed, destinationIds, targets } =
    options;
  const byKey = new Map(
    attributes.map((attribute) => [attribute.key, attribute]),
  );

  for (const target of targets) {
    if (target !== WISHES_TARGET && !byKey.has(target)) {
      throw new GeneratorError(`Champ « ${target} » inconnu.`);
    }
  }

  let result = current.map((student) => ({ ...student }));
  for (const target of targets) {
    const attribute = byKey.get(target);
    if (!attribute) continue;
    const values = generateAttributeValues(
      attribute,
      current.length,
      effectiveSeed(seed, attribute.seed),
    );
    result = result.map((student, index) => ({
      ...student,
      [target]: values[index],
    }));
  }

  const wishes = targets.includes(WISHES_TARGET)
    ? generateWishes(
        current.length,
        destinationIds,
        effectiveSeed(seed, wishesSeed),
      )
    : null;

  return { attributes: result, wishes };
}
