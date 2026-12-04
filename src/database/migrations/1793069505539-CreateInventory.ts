
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInventory1793069505539
  implements MigrationInterface
{
  name = 'CreateInventory1793069505539';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "products"
      ADD COLUMN "stockQuantity" integer,
      ADD COLUMN "minimumStock" integer NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      CREATE TABLE "inventory_movements" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" character varying NOT NULL,
        "productId" uuid NOT NULL,
        "type" character varying(20) NOT NULL,
        "quantity" integer NOT NULL,
        "previousQuantity" integer,
        "newQuantity" integer NOT NULL,
        "reason" character varying(250),
        "createdBy" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_d7597827c1dcffae889db3ab873"
          PRIMARY KEY ("id"),
        CONSTRAINT "FK_05715a7ea47e49653f164c0dd8c"
          FOREIGN KEY ("productId")
          REFERENCES "products"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "inventory_movements"
    `);

    await queryRunner.query(`
      ALTER TABLE "products"
      DROP COLUMN "minimumStock",
      DROP COLUMN "stockQuantity"
    `);
  }
}
