import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateStudentsAndWishes1794911230292 implements MigrationInterface {
  name = 'CreateStudentsAndWishes1794911230292';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "wishes" ("student_id" integer NOT NULL, "destination_id" integer NOT NULL, "rank" integer NOT NULL, CONSTRAINT "UQ_wishes_student_rank" UNIQUE ("student_id", "rank"), CONSTRAINT "CHK_wishes_rank" CHECK (rank BETWEEN 1 AND 5), CONSTRAINT "PK_wishes" PRIMARY KEY ("student_id", "destination_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "students" ("id" SERIAL NOT NULL, "attributes" jsonb NOT NULL, CONSTRAINT "CHK_students_attributes" CHECK (jsonb_typeof(attributes) = 'object'), CONSTRAINT "PK_7d7f07271ad4ce999880713f05e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "wishes" ADD CONSTRAINT "FK_wishes_student" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "wishes" ADD CONSTRAINT "FK_wishes_destination" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "wishes" DROP CONSTRAINT "FK_wishes_destination"`,
    );
    await queryRunner.query(
      `ALTER TABLE "wishes" DROP CONSTRAINT "FK_wishes_student"`,
    );
    await queryRunner.query(`DROP TABLE "students"`);
    await queryRunner.query(`DROP TABLE "wishes"`);
  }
}
