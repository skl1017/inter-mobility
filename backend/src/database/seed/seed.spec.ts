import { DataSource } from 'typeorm';
import {
  migrations,
  startTestDatabase,
  TestDatabase,
} from '../../../test/database.js';
import { Destination } from '../../destinations/destination.entity.js';
import { Attribute } from '../../rules/attribute.entity.js';
import { Configuration } from '../../rules/configuration.entity.js';
import { Criterion } from '../../rules/criterion.entity.js';
import { Student } from '../../students/student.entity.js';
import { Wish } from '../../students/wish.entity.js';
import { seedDatabase } from './seed.js';

describe('seedDatabase', () => {
  let database: TestDatabase;
  let dataSource: DataSource;

  async function snapshot() {
    return {
      destinations: await dataSource
        .getRepository(Destination)
        .find({ order: { id: 'ASC' } }),
      students: await dataSource
        .getRepository(Student)
        .find({ order: { id: 'ASC' } }),
      wishes: await dataSource
        .getRepository(Wish)
        .find({ order: { studentId: 'ASC', rank: 'ASC' } }),
    };
  }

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
      ],
    });
    await dataSource.initialize();
    await dataSource.runMigrations();
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  it('loads 50 destinations, 4 attributes, 1000 students and their 5 wishes', async () => {
    expect(await seedDatabase(dataSource)).toEqual({
      destinations: 50,
      attributes: 4,
      students: 1000,
      wishes: 5000,
    });
    expect(await dataSource.getRepository(Wish).count()).toBe(5000);
  });

  it('produces the same database when run again', async () => {
    const before = await snapshot();

    await seedDatabase(dataSource);

    expect(await snapshot()).toEqual(before);
  });

  it('keeps an attribute added by the admin and generates its values', async () => {
    const before = await snapshot();
    await dataSource.getRepository(Attribute).insert({
      key: 'age',
      name: 'Âge',
      type: 'integer',
      generation: { min: 18, max: 30 },
    });

    const summary = await seedDatabase(dataSource);

    expect(summary.attributes).toBe(5);
    const after = await snapshot();
    after.students.forEach((student, index) => {
      const { age, ...others } = student.attributes;
      expect(age).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThanOrEqual(30);
      expect(others).toEqual(before.students[index].attributes);
    });
    expect(after.wishes).toEqual(before.wishes);
  });
});
