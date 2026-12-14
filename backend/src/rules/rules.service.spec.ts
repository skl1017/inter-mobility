import { DataSource } from 'typeorm';
import {
  migrations,
  startTestDatabase,
  TEST_PASSWORDS,
  TestDatabase,
} from '../../test/database.js';
import { AssignmentsService } from '../assignments/assignments.service.js';
import { seedDatabase } from '../database/seed/seed.js';
import { Destination } from '../destinations/destination.entity.js';
import { GenerationSettings } from '../students/generation-settings.entity.js';
import { Student } from '../students/student.entity.js';
import { Wish } from '../students/wish.entity.js';
import { User } from '../users/user.entity.js';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';
import { Criterion } from './criterion.entity.js';
import { RulesService } from './rules.service.js';
import { RulesValidationError } from './validation.js';

describe('Adding a criterion without changing the code', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let rules: RulesService;
  let assignments: AssignmentsService;
  let configurationId: number;

  beforeAll(async () => {
    database = await startTestDatabase();
    dataSource = new DataSource({
      type: 'postgres',
      url: database.url,
      migrations,
      entities: [
        Destination,
        Student,
        Wish,
        Attribute,
        Configuration,
        Criterion,
        User,
        GenerationSettings,
      ],
    });
    await dataSource.initialize();
    await dataSource.runMigrations();
    await seedDatabase(dataSource, { passwords: TEST_PASSWORDS });

    rules = new RulesService(dataSource);
    assignments = new AssignmentsService(dataSource);

    ({ id: configurationId } = await dataSource
      .getRepository(Configuration)
      .save({ name: 'Configuration de test', algorithm: 'gale-shapley' }));
    for (const criterion of [
      { attributeKey: 'gpa', weight: 0.6, divisor: 4, tieBreakRank: 1 },
      {
        attributeKey: 'english_score',
        weight: 0.4,
        divisor: 990,
        tieBreakRank: 2,
      },
    ]) {
      await rules.addCriterion(configurationId, {
        ...criterion,
        thresholdType: null,
        thresholdValue: null,
      });
    }
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  it('changes the assignment once the 4 steps are done', async () => {
    const before = await assignments.run(configurationId);

    // 1 and 2. Define the attribute and generate it for every student.
    await rules.addAttribute({
      key: 'motivation',
      name: 'Note de la lettre de motivation',
      type: 'integer',
      generation: { min: 0, max: 20 },
    });
    const students = await dataSource
      .getRepository(Student)
      .find({ order: { id: 'ASC' } });
    for (const student of students) {
      expect(Number.isInteger(student.attributes.motivation)).toBe(true);
    }

    // 3. Use it as a criterion, with an eliminating threshold.
    await rules.addCriterion(configurationId, {
      attributeKey: 'motivation',
      weight: 0.5,
      divisor: 20,
      thresholdType: 'minimum',
      thresholdValue: 10,
      tieBreakRank: 3,
    });

    // 4. Run the assignment again.
    const after = await assignments.run(configurationId);

    expect(after.assignment).not.toEqual(before.assignment);
    for (const student of students) {
      const evaluation = after.evaluations.find(
        (e) => e.studentId === student.id,
      )!;
      if ((student.attributes.motivation as number) < 10) {
        expect(evaluation).toMatchObject({
          eliminated: true,
          failedThresholds: [{ attributeKey: 'motivation' }],
        });
        expect(after.assignment.get(student.id)).toBeNull();
      } else {
        expect(evaluation.eliminated).toBe(false);
      }
    }
  });

  it('rejects a criterion whose attribute does not exist', async () => {
    await expect(
      rules.addCriterion(configurationId, {
        attributeKey: 'unknown',
        weight: 1,
        divisor: 1,
        thresholdType: null,
        thresholdValue: null,
        tieBreakRank: 4,
      }),
    ).rejects.toThrow(RulesValidationError);
    expect(
      await dataSource
        .getRepository(Criterion)
        .countBy({ attributeKey: 'unknown' }),
    ).toBe(0);
  });

  it('refuses to run when an attribute was defined but not generated', async () => {
    // Inserted directly, bypassing addAttribute: no student has a value.
    await dataSource.getRepository(Attribute).insert({
      key: 'not_generated',
      name: 'Attribut non généré',
      type: 'integer',
      generation: { min: 0, max: 10 },
    });
    await rules.addCriterion(configurationId, {
      attributeKey: 'not_generated',
      weight: 1,
      divisor: 10,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 4,
    });

    await expect(assignments.run(configurationId)).rejects.toThrow(
      'valeur manquante pour « not_generated »',
    );
  });
});
