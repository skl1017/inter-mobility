import { BadRequestException } from '@nestjs/common';

// Filters are optional and combine with a logical AND.
export type ListDestinationsDto = {
  page: number;
  limit: number;
  // Country, as shown in the catalogue (in French).
  country?: string;
  // Part of the name or of the city, case insensitive.
  q?: string;
  // Keeps the destinations an English score of this value gets into.
  englishScore?: number;
  // Keeps the destinations a GPA of this value gets into.
  gpa?: number;
  // Keeps the destinations with at least this many seats.
  minSeats?: number;
};

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;
export const MAX_ENGLISH_SCORE = 990;
export const MAX_GPA = 4;
export const MAX_TEXT_LENGTH = 100;

type FieldError = { field: string; message: string };

// A value read from the query string: undefined when absent, null when
// invalid.
type Read<T> = T | undefined | null;

// Text of the query string, trimmed; an empty text counts as absent. Null when
// the parameter is repeated (not a string).
function readText(value: unknown): Read<string> {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return null;
  return value.trim() === '' ? undefined : value.trim();
}

// Whole number. Null when the text is not made of digits.
function readInteger(value: unknown): Read<number> {
  const text = readText(value);
  if (text === undefined || text === null) return text;
  return /^\d+$/.test(text) ? Number(text) : null;
}

// Number with an optional decimal point. Null when the text is not one.
function readDecimal(value: unknown): Read<number> {
  const text = readText(value);
  if (text === undefined || text === null) return text;
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

// Text to search, at most MAX_TEXT_LENGTH characters. Null when longer.
function readSearch(value: unknown): Read<string> {
  const text = readText(value);
  return text !== undefined && text !== null && text.length > MAX_TEXT_LENGTH
    ? null
    : text;
}

// Error for a value that is invalid (null) or out of [min, max].
function rangeError(
  field: string,
  value: Read<number>,
  [min, max]: [number, number],
  message: string,
): FieldError[] {
  const outOfRange =
    value !== undefined && value !== null && (value < min || value > max);
  return value === null || outOfRange ? [{ field, message }] : [];
}

// Error for a search text that is too long (null).
function searchError(field: string, value: Read<string>): FieldError[] {
  return value === null
    ? [
        {
          field,
          message: `Indiquez un texte de ${MAX_TEXT_LENGTH} caractères au plus.`,
        },
      ]
    : [];
}

// Checks the query string of the destination list: page, limit and filters.
// Every problem is reported; absent filters stay out of the result.
export function parseListDestinationsDto(query: unknown): ListDestinationsDto {
  const input = (query ?? {}) as Record<string, unknown>;
  const page = input.page === undefined ? 1 : readInteger(input.page);
  const limit =
    input.limit === undefined ? DEFAULT_LIMIT : readInteger(input.limit);
  const country = readSearch(input.country);
  const q = readSearch(input.q);
  const englishScore = readInteger(input.englishScore);
  const gpa = readDecimal(input.gpa);
  const minSeats = readInteger(input.minSeats);

  const errors = [
    ...rangeError(
      'page',
      page ?? null,
      [1, Number.MAX_SAFE_INTEGER],
      'Indiquez un numéro de page entier, à partir de 1.',
    ),
    ...rangeError(
      'limit',
      limit ?? null,
      [1, MAX_LIMIT],
      `Indiquez un nombre d'éléments par page entre 1 et ${MAX_LIMIT}.`,
    ),
    ...rangeError(
      'englishScore',
      englishScore,
      [0, MAX_ENGLISH_SCORE],
      `Indiquez un score d'anglais entier entre 0 et ${MAX_ENGLISH_SCORE}.`,
    ),
    ...rangeError(
      'gpa',
      gpa,
      [0, MAX_GPA],
      `Indiquez un GPA entre 0 et ${MAX_GPA}, avec un point (ex. 3.2).`,
    ),
    ...rangeError(
      'minSeats',
      minSeats,
      [1, Number.MAX_SAFE_INTEGER],
      'Indiquez un nombre de places entier, à partir de 1.',
    ),
    ...searchError('country', country),
    ...searchError('q', q),
  ];
  if (errors.length > 0) throw invalidQuery(errors);

  const filters = { country, q, englishScore, gpa, minSeats };
  const present = Object.entries(filters).filter(
    ([, value]) => value !== undefined,
  );
  return { page: page!, limit: limit!, ...Object.fromEntries(present) };
}

// Same body shape as the other 400 responses of the API.
function invalidQuery(errors: FieldError[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: 'Les paramètres de la requête ne sont pas valides.',
    errors,
  });
}
