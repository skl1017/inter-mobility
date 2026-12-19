import { Body, Controller, Get, Put } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { User } from '../users/user.entity.js';
import { parseWishesDto } from './dto/wishes.dto.js';
import { type WishView, WishesService } from './wishes.service.js';

// Wishes of the logged-in student: the student is the session's account,
// never an id in the URL or the body.
@Controller('api/me/wishes')
@Roles('student')
export class WishesController {
  constructor(private readonly wishes: WishesService) {}

  @Get()
  list(@CurrentUser() user: User): Promise<WishView[]> {
    return this.wishes.list(user);
  }

  // One request adds, removes or reorders: the list replaces every wish.
  @Put()
  replace(
    @CurrentUser() user: User,
    @Body() body: unknown,
  ): Promise<WishView[]> {
    return this.wishes.replace(user, parseWishesDto(body));
  }
}
