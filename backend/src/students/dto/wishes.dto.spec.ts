import { BadRequestException } from '@nestjs/common';
import type { FieldError } from './regenerate.dto.js';
import { parseWishesDto } from './wishes.dto.js';

// Errors of the 400 response thrown by `parse`.
function errorsOf(parse: () => unknown): FieldError[] {
  try {
    parse();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      message: string;
      errors: FieldError[];
    };
    expect(body.message).toBe('Les vœux ne sont pas valides.');
    return body.errors;
  }
  throw new Error('No error thrown');
}

describe('parseWishesDto', () => {
  it('accepts from 0 to 5 destinations, in the order sent', () => {
    expect(parseWishesDto({ destinationIds: [] })).toEqual({
      destinationIds: [],
    });
    expect(parseWishesDto({ destinationIds: [22, 8, 48, 41, 3] })).toEqual({
      destinationIds: [22, 8, 48, 41, 3],
    });
  });

  it('refuses a body without a list', () => {
    for (const body of [undefined, {}, { destinationIds: 22 }]) {
      expect(errorsOf(() => parseWishesDto(body))).toEqual([
        { field: 'destinationIds', message: expect.any(String) },
      ]);
    }
  });

  it('refuses more than 5 destinations and says how many to remove', () => {
    expect(
      errorsOf(() => parseWishesDto({ destinationIds: [1, 2, 3, 4, 5, 6, 7] })),
    ).toEqual([
      {
        field: 'destinationIds',
        message: 'Choisissez au plus 5 destinations : retirez-en 2.',
      },
    ]);
  });

  it('names a duplicate with the wish that already has it', () => {
    expect(
      errorsOf(() => parseWishesDto({ destinationIds: [22, 8, 22] })),
    ).toEqual([
      {
        field: 'destinationIds[2]',
        message:
          'La destination 22 est déjà choisie en vœu 1. Choisissez une autre destination.',
      },
    ]);
  });

  it('names every value that is not a destination id', () => {
    expect(
      errorsOf(() => parseWishesDto({ destinationIds: ['22', 8, 0, 1.5] })),
    ).toEqual(
      ['destinationIds[0]', 'destinationIds[2]', 'destinationIds[3]'].map(
        (field) => ({ field, message: expect.any(String) }),
      ),
    );
  });
});
