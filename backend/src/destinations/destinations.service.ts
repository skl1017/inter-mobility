import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { Destination } from './destination.entity.js';
import type { ListDestinationsDto } from './dto/list-destinations.dto.js';

export type DestinationPage = {
  items: Destination[];
  page: number;
  limit: number;
  // Destinations matching the filters, on every page.
  total: number;
};

@Injectable()
export class DestinationsService {
  constructor(private readonly dataSource: DataSource) {}

  // One page of the catalogue, sorted by name, with the filters applied.
  async list(dto: ListDestinationsDto): Promise<DestinationPage> {
    const { page, limit } = dto;
    const query = this.dataSource
      .getRepository(Destination)
      .createQueryBuilder('destination')
      // id breaks ties between two universities with the same name.
      .orderBy('destination.name', 'ASC')
      .addOrderBy('destination.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);
    const [items, total] = await applyFilters(query, dto).getManyAndCount();
    return { items, page, limit, total };
  }

  // One destination; 404 when the id is not in the catalogue.
  async get(id: number): Promise<Destination> {
    const destination = await this.dataSource
      .getRepository(Destination)
      .findOneBy({ id });
    if (!destination) {
      throw new NotFoundException(`La destination ${id} n'existe pas.`);
    }
    return destination;
  }

  // Countries of the catalogue, once each, in alphabetical order: the choices
  // of the country filter.
  async countries(): Promise<string[]> {
    const rows = await this.dataSource
      .getRepository(Destination)
      .createQueryBuilder('destination')
      .select('DISTINCT destination.country', 'country')
      .getRawMany<{ country: string }>();
    return rows
      .map(({ country }) => country)
      .sort((a, b) => a.localeCompare(b, 'fr'));
  }
}

// Adds one condition per filter present. Values are bound as parameters,
// never written into the SQL text.
function applyFilters(
  query: SelectQueryBuilder<Destination>,
  { country, q, englishScore, gpa, minSeats }: ListDestinationsDto,
): SelectQueryBuilder<Destination> {
  if (country !== undefined) {
    query.andWhere('destination.country = :country', { country });
  }
  if (q !== undefined) {
    query.andWhere('(destination.name ILIKE :q OR destination.city ILIKE :q)', {
      q: `%${escapeLike(q)}%`,
    });
  }
  if (englishScore !== undefined) {
    query.andWhere('destination.minEnglishScore <= :englishScore', {
      englishScore,
    });
  }
  if (gpa !== undefined) {
    query.andWhere('destination.minGpa <= :gpa', { gpa });
  }
  if (minSeats !== undefined) {
    query.andWhere('destination.seats >= :minSeats', { minSeats });
  }
  return query;
}

// Makes %, _ and \ match themselves in an ILIKE pattern.
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}
