import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import {
  type ConfigurationView,
  ConfigurationsService,
} from './configurations.service.js';
import {
  parseConfigurationDto,
  parseCriterionUpdateDto,
} from './dto/configuration.dto.js';

@Controller('api/configurations')
@Roles('admin')
export class ConfigurationsController {
  constructor(private readonly configurations: ConfigurationsService) {}

  @Get()
  list(): Promise<ConfigurationView[]> {
    return this.configurations.list();
  }

  @Post()
  create(@Body() body: unknown): Promise<ConfigurationView> {
    return this.configurations.create(parseConfigurationDto(body));
  }

  @Get(':configurationId')
  get(
    @Param('configurationId', ParseIntPipe) id: number,
  ): Promise<ConfigurationView> {
    return this.configurations.get(id);
  }

  @Put(':configurationId')
  replace(
    @Param('configurationId', ParseIntPipe) id: number,
    @Body() body: unknown,
  ): Promise<ConfigurationView> {
    return this.configurations.replace(id, parseConfigurationDto(body));
  }

  @Patch(':configurationId/criteria/:attributeKey')
  updateCriterion(
    @Param('configurationId', ParseIntPipe) id: number,
    @Param('attributeKey') attributeKey: string,
    @Body() body: unknown,
  ): Promise<ConfigurationView> {
    return this.configurations.updateCriterion(
      id,
      attributeKey,
      parseCriterionUpdateDto(body),
    );
  }
}
