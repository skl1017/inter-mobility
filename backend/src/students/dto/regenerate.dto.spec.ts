import { BadRequestException } from '@nestjs/common';
import { parseRegenerateDto } from './regenerate.dto.js';

// Returns the fields reported by a rejected body.
function fieldsRejected(body: unknown): string[] {
  try {
    parseRegenerateDto(body);
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse() as {
      errors: { field: string }[];
    };
    return response.errors.map(({ field }) => field);
  }
  throw new Error('the body was accepted');
}

describe('parseRegenerateDto', () => {
  it('accepts everything, a new seed with all, and a list of fields', () => {
    expect(parseRegenerateDto({ targets: 'all' })).toEqual({ targets: 'all' });
    expect(parseRegenerateDto({ seed: 7, targets: 'all' })).toEqual({
      seed: 7,
      targets: 'all',
    });
    expect(
      parseRegenerateDto({
        seeds: { gpa: 5, wishes: null },
        targets: ['gpa', 'wishes'],
      }),
    ).toEqual({ seeds: { gpa: 5, wishes: null }, targets: ['gpa', 'wishes'] });
  });

  it('refuses missing, empty or repeated targets', () => {
    expect(fieldsRejected({})).toEqual(['targets']);
    expect(fieldsRejected({ targets: [] })).toEqual(['targets']);
    expect(fieldsRejected({ targets: ['gpa', 'gpa'] })).toEqual(['targets']);
    expect(fieldsRejected({ targets: 'gpa' })).toEqual(['targets']);
  });

  it('refuses a seed that is negative, decimal, too large or not a number', () => {
    for (const seed of [-1, 1.5, 2147483648, '7']) {
      expect(fieldsRejected({ seed, targets: 'all' })).toEqual(['seed']);
    }
    expect(fieldsRejected({ seeds: { gpa: -3 }, targets: ['gpa'] })).toEqual([
      'seeds.gpa',
    ]);
    expect(
      fieldsRejected({ seeds: { gpa: 2147483648 }, targets: ['gpa'] }),
    ).toEqual(['seeds.gpa']);
  });

  it('refuses the global seed when not everything is regenerated', () => {
    expect(fieldsRejected({ seed: 7, targets: ['gpa'] })).toEqual(['seed']);
  });

  it('refuses an own seed for a field that is not a target', () => {
    expect(
      fieldsRejected({ seeds: { gpa: 5 }, targets: ['absences'] }),
    ).toEqual(['seeds.gpa']);
  });
});
