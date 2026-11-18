import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDestinations1794909100922 implements MigrationInterface {
  name = 'CreateDestinations1794909100922';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "destinations" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "city" character varying NOT NULL, "country" character varying NOT NULL, "latitude" double precision NOT NULL, "longitude" double precision NOT NULL, "seats" integer NOT NULL, "min_gpa" double precision NOT NULL, "min_english_score" integer NOT NULL, "source_url" text NOT NULL, CONSTRAINT "CHK_destinations_min_english_score" CHECK (min_english_score BETWEEN 0 AND 990), CONSTRAINT "CHK_destinations_min_gpa" CHECK (min_gpa BETWEEN 0 AND 4), CONSTRAINT "CHK_destinations_longitude" CHECK (longitude BETWEEN -180 AND 180), CONSTRAINT "CHK_destinations_latitude" CHECK (latitude BETWEEN -90 AND 90), CONSTRAINT "CHK_destinations_seats" CHECK (seats > 0), CONSTRAINT "PK_69c5e8db964dcb83d3a0640f3c7" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "destinations"`);
  }
}
