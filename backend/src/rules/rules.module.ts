import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';
import { Criterion } from './criterion.entity.js';
import { RulesService } from './rules.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Attribute, Configuration, Criterion])],
  providers: [RulesService],
})
export class RulesModule {}
