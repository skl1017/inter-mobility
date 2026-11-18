import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Destination } from './destination.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Destination])],
})
export class DestinationsModule {}
