import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';
import { AttributesController } from './attributes.controller.js';
import { ConfigurationsController } from './configurations.controller.js';
import { ConfigurationsService } from './configurations.service.js';
import { Criterion } from './criterion.entity.js';
import { RulesService } from './rules.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Attribute, Configuration, Criterion])],
  controllers: [AttributesController, ConfigurationsController],
  providers: [RulesService, ConfigurationsService],
})
export class RulesModule {}
