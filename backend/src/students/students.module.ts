import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GenerationSettings } from './generation-settings.entity.js';
import { GenerationController } from './generation.controller.js';
import { GenerationService } from './generation.service.js';
import { Attribute } from '../rules/attribute.entity.js';
import { Destination } from '../destinations/destination.entity.js';
import { Student } from './student.entity.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';
import { Wish } from './wish.entity.js';
import { WishesController } from './wishes.controller.js';
import { WishesService } from './wishes.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Student,
      Wish,
      GenerationSettings,
      Attribute,
      Destination,
    ]),
  ],
  controllers: [StudentsController, GenerationController, WishesController],
  providers: [StudentsService, GenerationService, WishesService],
})
export class StudentsModule {}
