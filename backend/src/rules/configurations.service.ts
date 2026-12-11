import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';
import { Criterion } from './criterion.entity.js';
import {
  type ConfigurationDto,
  configurationError,
  type CriterionDto,
  type CriterionUpdateDto,
} from './dto/configuration.dto.js';

export type ConfigurationView = ConfigurationDto & { id: number };

// Database columns to API format: threshold as one object, tie-break order
// as a list of attribute keys.
function toView({
  id,
  name,
  algorithm,
  criteria,
}: Configuration): ConfigurationView {
  const byId = [...criteria].sort((a, b) => a.id - b.id);
  const byRank = [...criteria].sort((a, b) => a.tieBreakRank - b.tieBreakRank);
  return {
    id,
    name,
    algorithm,
    criteria: byId.map((criterion): CriterionDto => {
      const view: CriterionDto = {
        attribute: criterion.attributeKey,
        weight: criterion.weight,
        divisor: criterion.divisor,
      };
      if (criterion.thresholdType !== null) {
        view.threshold = {
          type: criterion.thresholdType,
          value: criterion.thresholdValue!,
        };
      }
      return view;
    }),
    tieBreakOrder: byRank.map((criterion) => criterion.attributeKey),
  };
}

function configurationNotFound(id: number): NotFoundException {
  return new NotFoundException(`La configuration ${id} n'existe pas.`);
}

@Injectable()
export class ConfigurationsService {
  constructor(private readonly dataSource: DataSource) {}

  async list(): Promise<ConfigurationView[]> {
    const configurations = await this.dataSource
      .getRepository(Configuration)
      .find({ relations: { criteria: true }, order: { id: 'ASC' } });
    return configurations.map(toView);
  }

  async get(id: number): Promise<ConfigurationView> {
    const configuration = await this.dataSource
      .getRepository(Configuration)
      .findOne({ where: { id }, relations: { criteria: true } });
    if (!configuration) throw configurationNotFound(id);
    return toView(configuration);
  }

  async create(dto: ConfigurationDto): Promise<ConfigurationView> {
    const id = await this.dataSource.transaction(async (manager) => {
      await checkAttributesExist(manager, dto.criteria);
      const { id } = await manager.save(Configuration, {
        name: dto.name,
        algorithm: dto.algorithm,
      });
      await insertCriteria(manager, id, dto);
      return id;
    });
    return this.get(id);
  }

  // Replaces the name, the algorithm and every criterion: what the client
  // sends is the whole configuration.
  async replace(id: number, dto: ConfigurationDto): Promise<ConfigurationView> {
    await this.dataSource.transaction(async (manager) => {
      if (!(await manager.existsBy(Configuration, { id }))) {
        throw configurationNotFound(id);
      }
      await checkAttributesExist(manager, dto.criteria);
      await manager.update(
        Configuration,
        { id },
        { name: dto.name, algorithm: dto.algorithm },
      );
      await manager.delete(Criterion, { configurationId: id });
      await insertCriteria(manager, id, dto);
    });
    return this.get(id);
  }

  // Changes only the given fields of one criterion.
  async updateCriterion(
    id: number,
    attributeKey: string,
    dto: CriterionUpdateDto,
  ): Promise<ConfigurationView> {
    const criteria = this.dataSource.getRepository(Criterion);
    const criterion = await criteria.findOneBy({
      configurationId: id,
      attributeKey,
    });
    if (!criterion) {
      if (
        !(await this.dataSource.getRepository(Configuration).existsBy({ id }))
      ) {
        throw configurationNotFound(id);
      }
      throw new NotFoundException(
        `L'attribut « ${attributeKey} » n'est pas un critère de la configuration ${id}.`,
      );
    }

    if (dto.weight !== undefined) criterion.weight = dto.weight;
    if (dto.divisor !== undefined) criterion.divisor = dto.divisor;
    if (dto.threshold !== undefined) {
      criterion.thresholdType = dto.threshold?.type ?? null;
      criterion.thresholdValue = dto.threshold?.value ?? null;
    }
    await criteria.save(criterion);
    return this.get(id);
  }
}

// Checked on the server, whatever the client sent: an unknown attribute
// would make every assignment fail.
async function checkAttributesExist(
  manager: EntityManager,
  criteria: CriterionDto[],
): Promise<void> {
  const known = new Set(
    (await manager.find(Attribute)).map((attribute) => attribute.key),
  );
  const errors = criteria.flatMap((criterion, index) =>
    known.has(criterion.attribute)
      ? []
      : [
          {
            field: `criteria[${index}].attribute`,
            message: `L'attribut « ${criterion.attribute} » n'existe pas. Créez-le d'abord, ou choisissez un attribut existant.`,
          },
        ],
  );
  if (errors.length > 0) throw configurationError(errors);
}

async function insertCriteria(
  manager: EntityManager,
  configurationId: number,
  { criteria, tieBreakOrder }: ConfigurationDto,
): Promise<void> {
  await manager.insert(
    Criterion,
    criteria.map((criterion) => ({
      configurationId,
      attributeKey: criterion.attribute,
      weight: criterion.weight,
      divisor: criterion.divisor,
      thresholdType: criterion.threshold?.type ?? null,
      thresholdValue: criterion.threshold?.value ?? null,
      tieBreakRank: tieBreakOrder.indexOf(criterion.attribute) + 1,
    })),
  );
}
