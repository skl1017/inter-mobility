import { DataSource } from 'typeorm';
import {
  migrations,
  startTestDatabase,
  TEST_PASSWORDS,
  TestDatabase,
} from '../../../test/database.js';
import { Destination } from '../../destinations/destination.entity.js';
import { Attribute } from '../../rules/attribute.entity.js';
import { Configuration } from '../../rules/configuration.entity.js';
import { Criterion } from '../../rules/criterion.entity.js';
import { Student } from '../../students/student.entity.js';
import argon2 from 'argon2';
import { Wish } from '../../students/wish.entity.js';
import { User } from '../../users/user.entity.js';
import { ADMIN_EMAIL, seedDatabase, studentEmail } from './seed.js';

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
        User,
      ],
    });
    await dataSource.initialize();
    await dataSource.runMigrations();
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  const seed = () => seedDatabase(dataSource, { passwords: TEST_PASSWORDS });

  it('loads 50 destinations, 4 attributes, 1000 students and their 5 wishes', async () => {
    expect(await seed()).toEqual({
      destinations: 50,
      attributes: 4,
      students: 1000,
      wishes: 5000,
      accounts: 1001,
    });
    expect(await dataSource.getRepository(Wish).count()).toBe(5000);
  });

  it('produces the same database when run again', async () => {
    const before = await snapshot();

    await seed();

    expect(await snapshot()).toEqual(before);
  });

  it('gives every student an account and creates one admin', async () => {
    const users = dataSource.getRepository(User);
    const students = await dataSource
      .getRepository(Student)
      .find({ relations: { user: true }, order: { id: 'ASC' } });

    students.forEach((student, index) => {
      expect(student.user.email).toBe(studentEmail(index + 1));
      expect(student.user.role).toBe('student');
    });
    const admin = await users.findOneByOrFail({ email: ADMIN_EMAIL });
    expect(admin.role).toBe('admin');
    expect(await users.countBy({ role: 'admin' })).toBe(1);
  });

  it('stores only argon2 hashes of the passwords', async () => {
    const users = dataSource.getRepository(User);
    const student = await users.findOneByOrFail({ email: studentEmail(1) });
    const admin = await users.findOneByOrFail({ email: ADMIN_EMAIL });

    expect(student.passwordHash).toMatch(/^\$argon2id\$/);
    expect(
      await argon2.verify(student.passwordHash, TEST_PASSWORDS.student),
    ).toBe(true);
    expect(await argon2.verify(admin.passwordHash, TEST_PASSWORDS.admin)).toBe(
      true,
    );
    expect(
      await argon2.verify(admin.passwordHash, TEST_PASSWORDS.student),
    ).toBe(false);
  });

  it('keeps an attribute added by the admin and generates its values', async () => {
    const before = await snapshot();
    await dataSource.getRepository(Attribute).insert({
      key: 'age',
      name: 'Âge',
      type: 'integer',
      generation: { min: 18, max: 30 },
    });

    const summary = await seed();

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
