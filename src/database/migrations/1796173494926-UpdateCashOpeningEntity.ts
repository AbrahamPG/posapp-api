
import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateCashOpeningEntity1796173494926
  implements MigrationInterface
{
  name = 'UpdateCashOpeningEntity1796173494926';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      ADD "closedAt" TIMESTAMP WITH TIME ZONE
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      ADD "expectedCashCents" integer
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      ADD "countedCashCents" integer
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      ADD CONSTRAINT "CHK_0e413b92ba6c0be0bd4419ce65"
      CHECK ("expectedCashCents" IS NULL OR "expectedCashCents" >= 0)
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      ADD CONSTRAINT "CHK_b25ad56a5975b8e2ca9e25bcf3"
      CHECK ("countedCashCents" IS NULL OR "countedCashCents" >= 0)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      DROP CONSTRAINT "CHK_b25ad56a5975b8e2ca9e25bcf3"
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      DROP CONSTRAINT "CHK_0e413b92ba6c0be0bd4419ce65"
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      DROP COLUMN "countedCashCents"
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      DROP COLUMN "expectedCashCents"
    `);

    await queryRunner.query(`
      ALTER TABLE "cash_openings"
      DROP COLUMN "closedAt"
    `);
  }
}
