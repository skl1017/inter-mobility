import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateExecutions1798700000000 implements MigrationInterface {
  name = 'CreateExecutions1798700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "executions" ("id" SERIAL NOT NULL, "configuration_id" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "parameters" jsonb NOT NULL, "input" jsonb NOT NULL, "statistics" jsonb NOT NULL, "rounds" jsonb NOT NULL, "results" jsonb NOT NULL, CONSTRAINT "PK_executions" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "executions" ADD CONSTRAINT "FK_executions_configuration" FOREIGN KEY ("configuration_id") REFERENCES "configurations"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "executions" DROP CONSTRAINT "FK_executions_configuration"`,
    );
    await queryRunner.query(`DROP TABLE "executions"`);
  }
}
