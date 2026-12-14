import { Controller, Get, Query } from '@nestjs/common';
import {
  type DestinationPage,
  DestinationsService,
} from './destinations.service.js';
import { parseListDestinationsDto } from './dto/list-destinations.dto.js';

// Students and admins: AuthGuard requires a session, no role restriction.
@Controller('api/destinations')
export class DestinationsController {
  constructor(private readonly destinations: DestinationsService) {}

  @Get()
  list(@Query() query: unknown): Promise<DestinationPage> {
    return this.destinations.list(parseListDestinationsDto(query));
  }
}
