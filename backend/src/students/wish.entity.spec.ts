import { DataSource, Repository } from 'typeorm';
import {
  migrations,
  startTestDatabase,
  TestDatabase,
} from '../../test/database.js';
import { Destination } from '../destinations/destination.entity.js';
import { User } from '../users/user.entity.js';
import { Student } from './student.entity.js';
import { Wish } from './wish.entity.js';

describe('Student and Wish', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let students: Repository<Student>;
  let wishes: Repository<Wish>;
  let destinationIds: number[];

  beforeAll(async () => {
    database = await startTestDatabase();
    dataSource = new DataSource({
      type: 'postgres',
      url: database.url,
      entities: [Destination, Student, Wish, User],
      migrations,
    });
    await dataSource.initialize();
    await dataSource.runMigrations();
    students = dataSource.getRepository(Student);
    wishes = dataSource.getRepository(Wish);

    const saved = await dataSource.getRepository(Destination).save(
      Array.from({ length: 6 }, (_, i) => ({
        name: `University ${i}`,
        city: 'City',
        country: 'Country',
        latitude: 0,
        longitude: 0,
        seats: 2,
        minGpa: 2,
        minEnglishScore: 600,
        sourceUrl: 'https://example.org',
      })),
    );
    destinationIds = saved.map((destination) => destination.id);
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  it('creates the tables from an empty database', async () => {
    const queryRunner = dataSource.createQueryRunner();
    const hasStudents = await queryRunner.hasTable('students');
    const hasWishes = await queryRunner.hasTable('wishes');
    await queryRunner.release();

    expect(hasStudents).toBe(true);
    expect(hasWishes).toBe(true);
  });

  // Each test works on its own student, so tests do not depend on each other.
  async function newStudent(): Promise<Student> {
    return students.save({ attributes: { gpa: 3.1, associative_life: true } });
  }

  function wish(student: Student, rank: number, destinationIndex = rank - 1) {
    return {
      studentId: student.id,
      destinationId: destinationIds[destinationIndex],
      rank,
    };
  }

  it('stores the attributes as a JSON map', async () => {
    const student = await students.save({
      attributes: { gpa: 3.4, english_score: 870, associative_life: false },
    });

    expect(
      (await students.findOneByOrFail({ id: student.id })).attributes,
    ).toEqual({ gpa: 3.4, english_score: 870, associative_life: false });
  });

  it('rejects attributes that are not a JSON object', async () => {
    await expect(
      students.save({ attributes: [] as unknown as Student['attributes'] }),
    ).rejects.toThrow('CHK_students_attributes');
  });

  it('saves five ordered wishes', async () => {
    const student = await newStudent();
    await wishes.save([1, 2, 3, 4, 5].map((rank) => wish(student, rank)));

    const saved = await students.findOneOrFail({
      where: { id: student.id },
      relations: { wishes: true },
      order: { wishes: { rank: 'ASC' } },
    });
    expect(saved.wishes.map((w) => w.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it.each([0, 6, -1])('rejects rank %i', async (rank) => {
    const student = await newStudent();

    await expect(wishes.insert(wish(student, rank, 0))).rejects.toThrow(
      'CHK_wishes_rank',
    );
  });

  it('rejects two wishes for the same destination', async () => {
    const student = await newStudent();
    await wishes.insert(wish(student, 1, 0));

    await expect(wishes.insert(wish(student, 2, 0))).rejects.toThrow(
      'PK_wishes',
    );
  });

  it('rejects two wishes with the same rank', async () => {
    const student = await newStudent();
    await wishes.insert(wish(student, 1, 0));

    await expect(wishes.insert(wish(student, 1, 1))).rejects.toThrow(
      'UQ_wishes_student_rank',
    );
  });

  it('rejects a sixth wish', async () => {
    const student = await newStudent();
    await wishes.insert([1, 2, 3, 4, 5].map((rank) => wish(student, rank)));

    // Ranks 1 to 5 are taken and any other rank is out of range.
    await expect(wishes.insert(wish(student, 6, 5))).rejects.toThrow(
      'CHK_wishes_rank',
    );
    await expect(wishes.insert(wish(student, 5, 5))).rejects.toThrow(
      'UQ_wishes_student_rank',
    );
  });

  it('rejects a wish for an unknown destination', async () => {
    const student = await newStudent();

    await expect(
      wishes.insert({ studentId: student.id, destinationId: 999_999, rank: 1 }),
    ).rejects.toThrow('FK_wishes_destination');
  });

  it('deletes the wishes of a deleted student', async () => {
    const student = await newStudent();
    await wishes.insert(wish(student, 1));

    await students.delete({ id: student.id });

    expect(await wishes.countBy({ studentId: student.id })).toBe(0);
  });
});
