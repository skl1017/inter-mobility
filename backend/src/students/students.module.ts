import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GenerationSettings } from './generation-settings.entity.js';
import { GenerationController } from './generation.controller.js';
import { GenerationService } from './generation.service.js';
import { Attribute } from '../rules/attribute.entity.js';
import { Student } from './student.entity.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';
import { Wish } from './wish.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Student, Wish, GenerationSettings, Attribute]),
  ],
  controllers: [StudentsController, GenerationController],
  providers: [StudentsService, GenerationService],
})
export class StudentsModule {}
