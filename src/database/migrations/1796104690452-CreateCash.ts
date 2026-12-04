import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCash1796104690452
  implements MigrationInterface
{
  name = 'CreateCash1796104690452';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "cash_openings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" character varying NOT NULL,
        "businessDate" date NOT NULL,
        "amountCents" integer NOT NULL,
        "openedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "UQ_cash_openings_tenant_business_date"
          UNIQUE ("tenantId", "businessDate"),

        CONSTRAINT "CHK_431e1c79a33c7858e390f2aae8"
          CHECK ("amountCents" >= 0),

        CONSTRAINT "PK_47282821a358fb0d05a5495b4e0"
          PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "cash_openings"
    `);
  }
}