import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  Attribute,
  type AttributeType,
  type GenerationParameters,
} from '../rules/attribute.entity.js';
import { GenerationSettings } from './generation-settings.entity.js';
import { effectiveSeed } from './generator.js';

// Target name of the wishes in the generation API (not an attribute key).
export const WISHES_TARGET = 'wishes';

export type GenerationField = {
  key: string;
  name: string;
  // Null for the wishes, which are not an attribute.
  type: AttributeType | null;
  generation: GenerationParameters | null;
  // Own seed of the field, null when it uses the global seed.
  seed: number | null;
  // Seed really used to generate the field.
  effectiveSeed: number;
};

export type GenerationView = { seed: number; fields: GenerationField[] };

// Attributes sorted by key, then the wishes.
export function toGenerationView(
  settings: GenerationSettings,
  attributes: Attribute[],
): GenerationView {
  const { seed } = settings;
  const fields: GenerationField[] = [...attributes]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((attribute) => ({
      key: attribute.key,
      name: attribute.name,
      type: attribute.type,
      generation: attribute.generation,
      seed: attribute.seed,
      effectiveSeed: effectiveSeed(seed, attribute.seed),
    }));

  fields.push({
    key: WISHES_TARGET,
    name: 'Vœux',
    type: null,
    generation: null,
    seed: settings.wishesSeed,
    effectiveSeed: effectiveSeed(seed, settings.wishesSeed),
  });

  return { seed, fields };
}

@Injectable()
export class GenerationService {
  constructor(private readonly dataSource: DataSource) {}

  // Read only.
  async get(): Promise<GenerationView> {
    const settings = await this.dataSource
      .getRepository(GenerationSettings)
      .findOneByOrFail({ id: 1 });
    const attributes = await this.dataSource.getRepository(Attribute).find();
    return toGenerationView(settings, attributes);
  }
}
