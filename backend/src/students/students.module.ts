import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Student } from './student.entity.js';
import { Wish } from './wish.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Student, Wish])],
})
export class StudentsModule {}
