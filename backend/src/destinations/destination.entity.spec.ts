import { DataSource, Repository } from 'typeorm';
import { startTestDatabase, TestDatabase } from '../../test/database.js';
import { CreateDestinations1794909100922 } from '../database/migrations/1794909100922-CreateDestinations.js';
import { Destination } from './destination.entity.js';

const valid: Omit<Destination, 'id'> = {
  name: 'University of Melbourne',
  city: 'Melbourne',
  country: 'Australia',
  latitude: -37.7963,
  longitude: 144.9614,
  seats: 4,
  minGpa: 3.2,
  minEnglishScore: 850,
  sourceUrl: 'https://www.wikidata.org/wiki/Q319078',
};

describe('Destination', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let destinations: Repository<Destination>;

  beforeAll(async () => {
    database = await startTestDatabase();
    dataSource = new DataSource({
      type: 'postgres',
      url: database.url,
      entities: [Destination],
      migrations: [CreateDestinations1794909100922],
    });
    await dataSource.initialize();
    destinations = dataSource.getRepository(Destination);
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  it('creates the table from an empty database', async () => {
    const executed = await dataSource.runMigrations();
    const queryRunner = dataSource.createQueryRunner();
    const hasTable = await queryRunner.hasTable('destinations');
    await queryRunner.release();

    expect(executed).toHaveLength(1);
    expect(hasTable).toBe(true);
  });

  it('saves a valid destination', async () => {
    const saved = await destinations.save({ ...valid });

    expect(await destinations.findOneByOrFail({ id: saved.id })).toEqual({
      id: saved.id,
      ...valid,
    });
  });

  it.each([
    { latitude: 90, longitude: 180 },
    { latitude: -90, longitude: -180 },
    { minGpa: 0, minEnglishScore: 0 },
    { minGpa: 4, minEnglishScore: 990 },
    { seats: 1 },
  ])('accepts the boundary values %o', async (values) => {
    await expect(
      destinations.save({ ...valid, ...values }),
    ).resolves.toBeDefined();
  });

  it.each([
    ['seats', { seats: 0 }],
    ['seats', { seats: -3 }],
    ['latitude', { latitude: 90.1 }],
    ['latitude', { latitude: -90.1 }],
    ['longitude', { longitude: 180.1 }],
    ['longitude', { longitude: -180.1 }],
    ['min_gpa', { minGpa: 4.1 }],
    ['min_gpa', { minGpa: -0.1 }],
    ['min_english_score', { minEnglishScore: 991 }],
    ['min_english_score', { minEnglishScore: -1 }],
  ])('rejects an invalid %s (%o)', async (column, values) => {
    await expect(destinations.save({ ...valid, ...values })).rejects.toThrow(
      `CHK_destinations_${column}`,
    );
  });
});
