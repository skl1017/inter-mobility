import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';
import { Criterion } from './criterion.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Attribute, Configuration, Criterion])],
})
export class RulesModule {}
