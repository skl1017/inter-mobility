import { BadRequestException } from '@nestjs/common';
import { WISHES_PER_STUDENT } from '../generator.js';
import type { FieldError } from './regenerate.dto.js';

// Destinations by order of preference: the position in the list is the rank.
export type WishesDto = { destinationIds: number[] };

// Same body shape as the other 400 responses of the API, with the message
// of docs/openapi.yaml for the wishes.
export function invalidWishes(errors: FieldError[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: 'Les vœux ne sont pas valides.',
    errors,
  });
}

// Checks the body of a wishes request: a list of at most 5 destination ids,
// without duplicates. Every problem is reported. Whether each destination
// exists is checked by the service, against the database.
export function parseWishesDto(body: unknown): WishesDto {
  const { destinationIds } = (
    typeof body === 'object' && body !== null ? body : {}
  ) as Record<string, unknown>;
  if (!Array.isArray(destinationIds)) {
    throw invalidWishes([
      {
        field: 'destinationIds',
        message:
          'Indiquez la liste de vos destinations par ordre de préférence, par exemple [22, 8].',
      },
    ]);
  }
  if (destinationIds.length > WISHES_PER_STUDENT) {
    throw invalidWishes([
      {
        field: 'destinationIds',
        message: `Choisissez au plus ${WISHES_PER_STUDENT} destinations : retirez-en ${destinationIds.length - WISHES_PER_STUDENT}.`,
      },
    ]);
  }
  const errors = destinationIds.flatMap((id, index) =>
    checkDestinationId(destinationIds, id, index),
  );
  if (errors.length > 0) throw invalidWishes(errors);
  return { destinationIds: destinationIds as number[] };
}

// Problem with the destination at `index`, if any: not an id, or already
// chosen at a better rank.
function checkDestinationId(
  destinationIds: unknown[],
  id: unknown,
  index: number,
): FieldError[] {
  const field = `destinationIds[${index}]`;
  if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) {
    return [
      {
        field,
        message:
          "Indiquez l'identifiant d'une destination du catalogue, par exemple 22.",
      },
    ];
  }
  const first = destinationIds.indexOf(id);
  if (first < index) {
    return [
      {
        field,
        message: `La destination ${id} est déjà choisie en vœu ${first + 1}. Choisissez une autre destination.`,
      },
    ];
  }
  return [];
}
