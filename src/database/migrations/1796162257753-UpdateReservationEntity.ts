
import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateReservationEntity1796162257753
  implements MigrationInterface
{
  name = 'UpdateReservationEntity1796162257753';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "reservations"
      ALTER COLUMN "productId" DROP NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_reservations_tenant_start"
      ON "reservations" ("tenantId", "startAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "public"."IDX_reservations_tenant_start"
    `);

    await queryRunner.query(`
      ALTER TABLE "reservations"
      ALTER COLUMN "productId" SET NOT NULL
    `);
  }
}
