import { BadRequestException } from '@nestjs/common';

export type ListDestinationsDto = { page: number; limit: number };

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

type FieldError = { field: string; message: string };

// Reads an optional positive integer from the query string.
function readInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  return Number(value);
}

// Checks the query string of the destination list.
export function parseListDestinationsDto(query: unknown): ListDestinationsDto {
  const { page: rawPage, limit: rawLimit } = (query ?? {}) as Record<
    string,
    unknown
  >;
  const page = readInteger(rawPage, 1);
  const limit = readInteger(rawLimit, DEFAULT_LIMIT);

  const errors: FieldError[] = [];
  if (page === null || page < 1) {
    errors.push({
      field: 'page',
      message: 'Indiquez un numéro de page entier, à partir de 1.',
    });
  }
  if (limit === null || limit < 1 || limit > MAX_LIMIT) {
    errors.push({
      field: 'limit',
      message: `Indiquez un nombre d'éléments par page entre 1 et ${MAX_LIMIT}.`,
    });
  }
  if (errors.length > 0) {
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Les paramètres de la requête ne sont pas valides.',
      errors,
    });
  }
  return { page: page!, limit: limit! };
}
