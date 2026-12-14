import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGenerationSeeds1797260000000 implements MigrationInterface {
  name = 'AddGenerationSeeds1797260000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "generation_settings" ("id" integer NOT NULL, "seed" integer NOT NULL, "wishes_seed" integer, CONSTRAINT "CHK_generation_settings_singleton" CHECK (id = 1), CONSTRAINT "CHK_generation_settings_seed" CHECK (seed >= 0), CONSTRAINT "CHK_generation_settings_wishes_seed" CHECK (wishes_seed IS NULL OR wishes_seed >= 0), CONSTRAINT "PK_generation_settings" PRIMARY KEY ("id"))`,
    );
    // The seed used so far was 42: the stored data was generated with it.
    await queryRunner.query(
      `INSERT INTO "generation_settings" ("id", "seed") VALUES (1, 42)`,
    );
    await queryRunner.query(`ALTER TABLE "attributes" ADD "seed" integer`);
    await queryRunner.query(
      `ALTER TABLE "attributes" ADD CONSTRAINT "CHK_attributes_seed" CHECK (seed IS NULL OR seed >= 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "attributes" DROP CONSTRAINT "CHK_attributes_seed"`,
    );
    await queryRunner.query(`ALTER TABLE "attributes" DROP COLUMN "seed"`);
    await queryRunner.query(`DROP TABLE "generation_settings"`);
  }
}
