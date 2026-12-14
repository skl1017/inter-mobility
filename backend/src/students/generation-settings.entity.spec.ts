import { DataSource, Repository } from 'typeorm';
import {
  migrations,
  startTestDatabase,
  TestDatabase,
} from '../../test/database.js';
import { Attribute } from '../rules/attribute.entity.js';
import { GenerationSettings } from './generation-settings.entity.js';

describe('GenerationSettings', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let settings: Repository<GenerationSettings>;

  beforeAll(async () => {
    database = await startTestDatabase();
    dataSource = new DataSource({
      type: 'postgres',
      url: database.url,
      entities: [GenerationSettings, Attribute],
      migrations,
    });
    await dataSource.initialize();
    await dataSource.runMigrations();
    settings = dataSource.getRepository(GenerationSettings);
  });

  afterAll(async () => {
    await dataSource.destroy();
    await database.stop();
  });

  it('starts with the seed 42 used by the existing data', async () => {
    expect(await settings.findOneByOrFail({ id: 1 })).toEqual({
      id: 1,
      seed: 42,
      wishesSeed: null,
    });
  });

  it('keeps a single row', async () => {
    await expect(
      settings.insert({ id: 2, seed: 1, wishesSeed: null }),
    ).rejects.toThrow('CHK_generation_settings_singleton');
  });

  it('refuses a negative seed', async () => {
    await expect(settings.update({ id: 1 }, { seed: -1 })).rejects.toThrow(
      'CHK_generation_settings_seed',
    );
    await expect(
      settings.update({ id: 1 }, { wishesSeed: -1 }),
    ).rejects.toThrow('CHK_generation_settings_wishes_seed');
  });

  it('accepts an own seed on an attribute, and none', async () => {
    const attributes = dataSource.getRepository(Attribute);
    await attributes.insert({
      key: 'gpa',
      name: 'Moyenne générale (GPA)',
      type: 'number',
      generation: { min: 0, max: 4 },
    });
    await attributes.update({ key: 'gpa' }, { seed: 5 });

    expect((await attributes.findOneByOrFail({ key: 'gpa' })).seed).toBe(5);
    await expect(
      attributes.update({ key: 'gpa' }, { seed: -1 }),
    ).rejects.toThrow('CHK_attributes_seed');
  });
});
