import { BadRequestException } from '@nestjs/common';
import { parseListDestinationsDto } from './list-destinations.dto.js';

// Fields named by the 400 error thrown for this query.
function errorFields(query: object): string[] {
  try {
    parseListDestinationsDto(query);
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      errors: { field: string }[];
    };
    return body.errors.map(({ field }) => field);
  }
  throw new Error('Expected a validation error.');
}

describe('parseListDestinationsDto', () => {
  it('defaults to the first page of 20 destinations', () => {
    expect(parseListDestinationsDto({})).toEqual({ page: 1, limit: 20 });
  });

  it('reads page and limit from the query string', () => {
    expect(parseListDestinationsDto({ page: '3', limit: '100' })).toEqual({
      page: 3,
      limit: 100,
    });
  });

  it.each([
    [{ page: '0' }, ['page']],
    [{ page: 'abc' }, ['page']],
    [{ page: '1.5' }, ['page']],
    [{ limit: '0' }, ['limit']],
    [{ limit: '101' }, ['limit']],
    [{ page: '-1', limit: 'x' }, ['page', 'limit']],
  ])('rejects %j', (query, fields) => {
    expect(errorFields(query)).toEqual(fields);
  });
});
