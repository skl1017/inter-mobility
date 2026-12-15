import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { GenerationSettings } from '../students/generation-settings.entity.js';
import {
  generateAttributeValues,
  GeneratorError,
} from '../students/generator.js';
import { Student } from '../students/student.entity.js';
import { Attribute } from './attribute.entity.js';
import { Criterion } from './criterion.entity.js';
import { type AttributeDto, attributeError } from './dto/attribute.dto.js';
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

  // Creates an attribute from the admin form: the generation parameters are
  // checked by the generator, and an invalid one leaves nothing behind.
  async createAttribute(dto: AttributeDto): Promise<AttributeView> {
    try {
      await this.addAttribute(dto);
    } catch (error) {
      if (error instanceof GeneratorError) {
        throw attributeError([{ field: 'generation', message: error.message }]);
      }
      throw error;
    }
    return this.findAttribute(dto.key);
  }

  // Only the name changes: the key, the type and the generation parameters
  // are fixed, so the generated values stay the same.
  async renameAttribute(key: string, name: string): Promise<AttributeView> {
    const attribute = await this.dataSource
      .getRepository(Attribute)
      .findOneBy({ key });
    if (!attribute) {
      throw new NotFoundException(`L'attribut « ${key} » n'existe pas.`);
    }
    attribute.name = name;
    await this.dataSource.getRepository(Attribute).save(attribute);
    return this.findAttribute(key);
  }

  private async findAttribute(key: string): Promise<AttributeView> {
    const attribute = await this.dataSource
      .getRepository(Attribute)
      .findOneByOrFail({ key });
    return {
      key: attribute.key,
      name: attribute.name,
      type: attribute.type,
      generation: attribute.generation,
    };
  }

  // Defines an attribute and generates its value for every student, in one
  // transaction: no student is ever left without a value. Uses the global
  // seed stored in the database unless another one is given.
  async addAttribute(
    attribute: Omit<Attribute, 'seed'>,
    seed?: number,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      if (await manager.existsBy(Attribute, { key: attribute.key })) {
        throw new ConflictException(
          `L'attribut « ${attribute.key} » existe déjà.`,
        );
      }
      await manager.insert(Attribute, attribute);

      const globalSeed =
        seed ??
        (await manager.findOneByOrFail(GenerationSettings, { id: 1 })).seed;

      // Students in id order, as in the seed: the values are the same as if
      // the attribute had existed when the students were generated.
      const students = await manager.find(Student, { order: { id: 'ASC' } });
      const values = generateAttributeValues(
        attribute,
        students.length,
        globalSeed,
      );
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
