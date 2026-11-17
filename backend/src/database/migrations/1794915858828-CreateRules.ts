import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRules1794915858828 implements MigrationInterface {
  name = 'CreateRules1794915858828';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "attributes" ("key" character varying NOT NULL, "name" character varying NOT NULL, "type" character varying NOT NULL, "generation" jsonb NOT NULL, CONSTRAINT "CHK_attributes_generation" CHECK (jsonb_typeof(generation) = 'object'), CONSTRAINT "CHK_attributes_type" CHECK (type IN ('number', 'integer', 'boolean')), CONSTRAINT "PK_attributes" PRIMARY KEY ("key"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "criteria" ("id" SERIAL NOT NULL, "configuration_id" integer NOT NULL, "attribute_key" character varying NOT NULL, "weight" double precision NOT NULL, "divisor" double precision NOT NULL, "threshold_type" character varying, "threshold_value" double precision, "tie_break_rank" integer NOT NULL, CONSTRAINT "UQ_criteria_configuration_tie_break_rank" UNIQUE ("configuration_id", "tie_break_rank"), CONSTRAINT "UQ_criteria_configuration_attribute" UNIQUE ("configuration_id", "attribute_key"), CONSTRAINT "CHK_criteria_tie_break_rank" CHECK (tie_break_rank >= 1), CONSTRAINT "CHK_criteria_threshold" CHECK ((threshold_type IS NULL) = (threshold_value IS NULL)), CONSTRAINT "CHK_criteria_threshold_type" CHECK (threshold_type IN ('minimum', 'maximum')), CONSTRAINT "CHK_criteria_divisor" CHECK (divisor > 0), CONSTRAINT "PK_criteria" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "configurations" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "algorithm" character varying NOT NULL, CONSTRAINT "PK_configurations" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "criteria" ADD CONSTRAINT "FK_criteria_configuration" FOREIGN KEY ("configuration_id") REFERENCES "configurations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "criteria" ADD CONSTRAINT "FK_criteria_attribute" FOREIGN KEY ("attribute_key") REFERENCES "attributes"("key") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "criteria" DROP CONSTRAINT "FK_criteria_attribute"`,
    );
    await queryRunner.query(
      `ALTER TABLE "criteria" DROP CONSTRAINT "FK_criteria_configuration"`,
    );
    await queryRunner.query(`DROP TABLE "configurations"`);
    await queryRunner.query(`DROP TABLE "criteria"`);
    await queryRunner.query(`DROP TABLE "attributes"`);
  }
}
