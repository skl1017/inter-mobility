import { DataSource, Repository } from 'typeorm';
import {
  migrations,
  startTestDatabase,
  TestDatabase,
} from '../../test/database.js';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';
import { Criterion } from './criterion.entity.js';

describe('Attribute, Configuration and Criterion', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let attributes: Repository<Attribute>;
  let configurations: Repository<Configuration>;
  let criteria: Repository<Criterion>;

  beforeAll(async () => {
    database = await startTestDatabase();
    dataSource = new DataSource({
      type: 'postgres',
      url: database.url,
      entities: [Attribute, Configuration, Criterion],
      migrations,
    });
    await dataSource.initialize();
    await dataSource.runMigrations();
    attributes = dataSource.getRepository(Attribute);
    configurations = dataSource.getRepository(Configuration);
    criteria = dataSource.getRepository(Criterion);

    await attributes.insert([
      {
        key: 'english_score',
        name: "Score d'anglais",
        type: 'number',
        generation: { min: 0, max: 990 },
      },
      {
        key: 'absences',
        name: "Nombre d'absences",
        type: 'integer',
        generation: { min: 0, max: 20 },
      },
    ]);
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  // Each test works on its own configuration, so tests do not depend on each other.
  function newConfiguration(): Promise<Configuration> {
    return configurations.save({ name: 'Test', algorithm: 'gale-shapley' });
  }

  function criterion(
    configuration: Configuration,
    values: Partial<Criterion> = {},
  ) {
    return {
      configurationId: configuration.id,
      attributeKey: 'english_score',
      weight: 0.3,
      divisor: 990,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 1,
      ...values,
    };
  }

  it('creates the tables from an empty database', async () => {
    const queryRunner = dataSource.createQueryRunner();
    const tables = await Promise.all(
      ['attributes', 'configurations', 'criteria'].map((table) =>
        queryRunner.hasTable(table),
      ),
    );
    await queryRunner.release();

    expect(tables).toEqual([true, true, true]);
  });

  describe('Attribute', () => {
    it('stores the generation parameters as a JSON object', async () => {
      await attributes.insert({
        key: 'associative_life',
        name: 'Engagement associatif',
        type: 'boolean',
        generation: { probability: 0.3 },
      });

      expect(
        await attributes.findOneByOrFail({ key: 'associative_life' }),
      ).toEqual({
        key: 'associative_life',
        name: 'Engagement associatif',
        type: 'boolean',
        generation: { probability: 0.3 },
        seed: null,
      });
    });

    it('rejects a key that already exists', async () => {
      await expect(
        attributes.insert({
          key: 'absences',
          name: 'Absences',
          type: 'integer',
          generation: {},
        }),
      ).rejects.toThrow('PK_attributes');
    });

    it('rejects an unknown type', async () => {
      await expect(
        attributes.insert({
          key: 'nationality',
          name: 'Nationalité',
          type: 'text' as Attribute['type'],
          generation: {},
        }),
      ).rejects.toThrow('CHK_attributes_type');
    });

    it('rejects generation parameters that are not a JSON object', async () => {
      await expect(
        attributes.insert({
          key: 'age',
          name: 'Âge',
          type: 'integer',
          generation: [] as unknown as Attribute['generation'],
        }),
      ).rejects.toThrow('CHK_attributes_generation');
    });

    it('cannot be deleted while a criterion uses it', async () => {
      const configuration = await newConfiguration();
      await criteria.insert(
        criterion(configuration, { attributeKey: 'absences' }),
      );

      await expect(attributes.delete({ key: 'absences' })).rejects.toThrow(
        'FK_criteria_attribute',
      );
    });
  });

  describe('Criterion', () => {
    it('saves the criteria of a configuration', async () => {
      const configuration = await newConfiguration();
      await criteria.insert([
        criterion(configuration, {
          thresholdType: 'minimum',
          thresholdValue: 600,
        }),
        criterion(configuration, {
          attributeKey: 'absences',
          weight: -0.1,
          divisor: 20,
          thresholdType: 'maximum',
          thresholdValue: 10,
          tieBreakRank: 2,
        }),
      ]);

      const saved = await configurations.findOneOrFail({
        where: { id: configuration.id },
        relations: { criteria: true },
        order: { criteria: { tieBreakRank: 'ASC' } },
      });
      expect(
        saved.criteria.map(({ attributeKey, weight, thresholdType }) => ({
          attributeKey,
          weight,
          thresholdType,
        })),
      ).toEqual([
        {
          attributeKey: 'english_score',
          weight: 0.3,
          thresholdType: 'minimum',
        },
        { attributeKey: 'absences', weight: -0.1, thresholdType: 'maximum' },
      ]);
    });

    it('rejects an attribute that does not exist', async () => {
      const configuration = await newConfiguration();

      await expect(
        criteria.insert(criterion(configuration, { attributeKey: 'unknown' })),
      ).rejects.toThrow('FK_criteria_attribute');
    });

    it('rejects a configuration that does not exist', async () => {
      await expect(
        criteria.insert(
          criterion({ id: 999_999 } as Configuration, { tieBreakRank: 1 }),
        ),
      ).rejects.toThrow('FK_criteria_configuration');
    });

    it('rejects a threshold type other than minimum or maximum', async () => {
      const configuration = await newConfiguration();

      await expect(
        criteria.insert(
          criterion(configuration, {
            thresholdType: 'equal' as Criterion['thresholdType'],
            thresholdValue: 600,
          }),
        ),
      ).rejects.toThrow('CHK_criteria_threshold_type');
    });

    it.each([
      { thresholdType: 'minimum' as const, thresholdValue: null },
      { thresholdType: null, thresholdValue: 600 },
    ])('rejects an incomplete threshold %o', async (threshold) => {
      const configuration = await newConfiguration();

      await expect(
        criteria.insert(criterion(configuration, threshold)),
      ).rejects.toThrow('CHK_criteria_threshold');
    });

    it.each([0, -990])('rejects divisor %i', async (divisor) => {
      const configuration = await newConfiguration();

      await expect(
        criteria.insert(criterion(configuration, { divisor })),
      ).rejects.toThrow('CHK_criteria_divisor');
    });

    it('rejects a tie-break rank below 1', async () => {
      const configuration = await newConfiguration();

      await expect(
        criteria.insert(criterion(configuration, { tieBreakRank: 0 })),
      ).rejects.toThrow('CHK_criteria_tie_break_rank');
    });

    it('rejects the same attribute twice in a configuration', async () => {
      const configuration = await newConfiguration();
      await criteria.insert(criterion(configuration));

      await expect(
        criteria.insert(criterion(configuration, { tieBreakRank: 2 })),
      ).rejects.toThrow('UQ_criteria_configuration_attribute');
    });

    it('rejects the same tie-break rank twice in a configuration', async () => {
      const configuration = await newConfiguration();
      await criteria.insert(criterion(configuration));

      await expect(
        criteria.insert(criterion(configuration, { attributeKey: 'absences' })),
      ).rejects.toThrow('UQ_criteria_configuration_tie_break_rank');
    });

    it('deletes the criteria of a deleted configuration', async () => {
      const configuration = await newConfiguration();
      await criteria.insert(criterion(configuration));

      await configurations.delete({ id: configuration.id });

      expect(
        await criteria.countBy({ configurationId: configuration.id }),
      ).toBe(0);
    });
  });
});
