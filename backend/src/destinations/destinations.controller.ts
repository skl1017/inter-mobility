import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import type { Destination } from './destination.entity.js';
import {
  type DestinationPage,
  DestinationsService,
} from './destinations.service.js';
import { parseListDestinationsDto } from './dto/list-destinations.dto.js';

// Students and admins: AuthGuard requires a session, no role restriction.
@Controller('api/destinations')
export class DestinationsController {
  constructor(private readonly destinations: DestinationsService) {}

  // Filters in the query string: country, q, englishScore, gpa, minSeats.
  @Get()
  list(@Query() query: unknown): Promise<DestinationPage> {
    return this.destinations.list(parseListDestinationsDto(query));
  }

  // Declared before ':destinationId', so « countries » is not read as an id.
  @Get('countries')
  countries(): Promise<string[]> {
    return this.destinations.countries();
  }

  @Get(':destinationId')
  get(@Param('destinationId', ParseIntPipe) id: number): Promise<Destination> {
    return this.destinations.get(id);
  }
}
