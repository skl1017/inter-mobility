import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import {
  Attribute,
  type AttributeType,
  type GenerationParameters,
} from '../rules/attribute.entity.js';
import { GenerationSettings } from './generation-settings.entity.js';
import {
  effectiveSeed,
  GeneratorError,
  regenerateStudents,
  WISHES_TARGET,
} from './generator.js';
import { invalidRequest, type RegenerateDto } from './dto/regenerate.dto.js';
import { Student } from './student.entity.js';
import { Wish } from './wish.entity.js';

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

export type RegenerationResult = {
  // Fields regenerated, in the order they were regenerated.
  regenerated: string[];
  studentCount: number;
  generation: GenerationView;
};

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
  // Regenerates the targeted fields and stores the seeds they were made
  // with, in one transaction (ADR 0010). Accounts, sessions and student ids
  // are never touched.
  async regenerate(dto: RegenerateDto): Promise<RegenerationResult> {
    return this.dataSource.transaction(async (manager) => {
      // Locked: two regenerations run one after the other.
      const settings = await manager.findOneOrFail(GenerationSettings, {
        where: { id: 1 },
        lock: { mode: 'pessimistic_write' },
      });
      const attributes = await manager.find(Attribute, {
        order: { key: 'ASC' },
      });
      const students = await manager.find(Student, { order: { id: 'ASC' } });
      const destinationIds = (await manager.find(Destination)).map(
        ({ id }) => id,
      );

      const fields = [...attributes.map(({ key }) => key), WISHES_TARGET];
      const targets = dto.targets === 'all' ? fields : [...dto.targets];
      const unknown = targets.filter((target) => !fields.includes(target));
      if (unknown.length > 0) {
        throw invalidRequest([
          {
            field: 'targets',
            message: `Champs inconnus : ${unknown.join(', ')}. Champs valides : ${fields.join(', ')}.`,
          },
        ]);
      }
      for (const key of Object.keys(dto.seeds ?? {})) {
        if (!fields.includes(key)) {
          throw invalidRequest([
            {
              field: `seeds.${key}`,
              message: `Le champ « ${key} » n'existe pas.`,
            },
          ]);
        }
      }

      if (dto.seed !== undefined) settings.seed = dto.seed;
      for (const [key, value] of Object.entries(dto.seeds ?? {})) {
        if (key === WISHES_TARGET) {
          settings.wishesSeed = value;
        } else {
          attributes.find((attribute) => attribute.key === key)!.seed = value;
        }
      }

      let generated: ReturnType<typeof regenerateStudents>;
      try {
        generated = regenerateStudents({
          attributes,
          current: students.map(({ attributes }) => attributes),
          seed: settings.seed,
          wishesSeed: settings.wishesSeed,
          destinationIds,
          targets,
        });
      } catch (error) {
        if (error instanceof GeneratorError) {
          throw new UnprocessableEntityException(error.message);
        }
        throw error;
      }

      await manager.save(GenerationSettings, settings);
      await manager.save(Attribute, attributes);

      const attributeTargets = targets.filter((t) => t !== WISHES_TARGET);
      if (attributeTargets.length > 0) {
        // One statement for every student: a query per student would be too
        // slow on the hosted database.
        const rows = students.map(({ id }, index) => ({
          id,
          attributes: generated.attributes[index],
        }));
        await manager.query(
          `UPDATE students SET attributes = v.attributes
           FROM (SELECT (e->>'id')::int AS id, e->'attributes' AS attributes
                 FROM jsonb_array_elements($1::jsonb) AS e) v
           WHERE students.id = v.id`,
          [JSON.stringify(rows)],
        );
      }

      if (generated.wishes) {
        await manager.query('DELETE FROM wishes');
        await manager.insert(
          Wish,
          students.flatMap(({ id }, index) =>
            (generated.wishes as number[][])[index].map(
              (destinationId, rank) => ({
                studentId: id,
                destinationId,
                rank: rank + 1,
              }),
            ),
          ),
        );
      }

      return {
        regenerated: targets,
        studentCount: students.length,
        generation: toGenerationView(settings, attributes),
      };
    });
  }
}
