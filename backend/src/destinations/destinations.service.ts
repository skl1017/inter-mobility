import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Destination } from './destination.entity.js';
import type { ListDestinationsDto } from './dto/list-destinations.dto.js';

export type DestinationPage = {
  items: Destination[];
  page: number;
  limit: number;
  total: number;
};

@Injectable()
export class DestinationsService {
  constructor(private readonly dataSource: DataSource) {}

  async list({ page, limit }: ListDestinationsDto): Promise<DestinationPage> {
    const [items, total] = await this.dataSource
      .getRepository(Destination)
      .findAndCount({
        // id breaks ties between two universities with the same name.
        order: { name: 'ASC', id: 'ASC' },
        skip: (page - 1) * limit,
        take: limit,
      });
    return { items, page, limit, total };
  }
}
