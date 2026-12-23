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

  it('reads every filter, trims texts and leaves absent ones out', () => {
    expect(
      parseListDestinationsDto({
        country: ' Japon ',
        q: 'tokyo',
        englishScore: '800',
        gpa: '3.2',
        minSeats: '10',
      }),
    ).toEqual({
      page: 1,
      limit: 20,
      country: 'Japon',
      q: 'tokyo',
      englishScore: 800,
      gpa: 3.2,
      minSeats: 10,
    });
    expect(parseListDestinationsDto({ country: '', q: '  ' })).toEqual({
      page: 1,
      limit: 20,
    });
  });

  it.each([
    [{ englishScore: '991' }, ['englishScore']],
    [{ englishScore: '7.5' }, ['englishScore']],
    [{ gpa: '4.1' }, ['gpa']],
    [{ gpa: '3,2' }, ['gpa']],
    [{ minSeats: '0' }, ['minSeats']],
    [{ country: ['Japon', 'Chine'] }, ['country']],
    [{ q: 'x'.repeat(101) }, ['q']],
    [{ gpa: 'abc', minSeats: '-1' }, ['gpa', 'minSeats']],
  ])('rejects the filter %j', (query, fields) => {
    expect(errorFields(query)).toEqual(fields);
  });
});
