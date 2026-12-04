
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderSource1796153114780
  implements MigrationInterface
{
  name = 'AddOrderSource1796153114780';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."orders_source_enum"
      AS ENUM('CATALOG', 'TABLE', 'WAITER', 'COUNTER')
    `);

    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD "source" "public"."orders_source_enum"
      NOT NULL DEFAULT 'COUNTER'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "orders"
      DROP COLUMN "source"
    `);

    await queryRunner.query(`
      DROP TYPE "public"."orders_source_enum"
    `);
  }
}
