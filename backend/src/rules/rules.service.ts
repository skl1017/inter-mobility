import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SEED } from '../database/seed/seed.js';
import { generateAttributeValues } from '../students/generator.js';
import { Student } from '../students/student.entity.js';
import { Attribute } from './attribute.entity.js';
import { Criterion } from './criterion.entity.js';
import { validateConfiguration } from './validation.js';

export type NewCriterion = Pick<
  Criterion,
  | 'attributeKey'
  | 'weight'
  | 'divisor'
  | 'thresholdType'
  | 'thresholdValue'
  | 'tieBreakRank'
>;

// The attribute as the admin sees it: its seed is shown by /generation.
export type AttributeView = Pick<
  Attribute,
  'key' | 'name' | 'type' | 'generation'
>;

@Injectable()
export class RulesService {
  constructor(private readonly dataSource: DataSource) {}

  async listAttributes(): Promise<AttributeView[]> {
    const attributes = await this.dataSource
      .getRepository(Attribute)
      .find({ order: { key: 'ASC' } });
    return attributes.map(({ key, name, type, generation }) => ({
      key,
      name,
      type,
      generation,
    }));
  }

  // Defines an attribute and generates its value for every student, in one
  // transaction: no student is ever left without a value.
  async addAttribute(
    attribute: Omit<Attribute, 'seed'>,
    seed = SEED,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.insert(Attribute, attribute);

      // Students in id order, as in the seed: the values are the same as if
      // the attribute had existed when the students were generated.
      const students = await manager.find(Student, { order: { id: 'ASC' } });
      const values = generateAttributeValues(attribute, students.length, seed);
      students.forEach((student, index) => {
        student.attributes[attribute.key] = values[index];
      });
      await manager.save(Student, students);
    });
  }

  // Checked on the server: the attribute must exist and the criterion be
  // complete, whatever the client sent.
  async addCriterion(
    configurationId: number,
    criterion: NewCriterion,
  ): Promise<void> {
    const attributes = await this.dataSource.getRepository(Attribute).find();
    validateConfiguration([criterion], attributes);
    await this.dataSource
      .getRepository(Criterion)
      .insert({ ...criterion, configurationId });
  }
}
