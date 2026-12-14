import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Student } from './student.entity.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';
import { Wish } from './wish.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Student, Wish])],
  controllers: [StudentsController],
  providers: [StudentsService],
})
export class StudentsModule {}
