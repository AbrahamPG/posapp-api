
import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizeBusinessTimestamps1796176417941
  implements MigrationInterface
{
  name = 'NormalizeBusinessTimestamps1796176417941';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // PAYMENTS: los timestamps históricos se interpretan como UTC.
    await queryRunner.query(`
      ALTER TABLE "payments"
      ALTER COLUMN "createdAt"
      TYPE timestamptz
      USING "createdAt" AT TIME ZONE 'UTC'
    `);

    // ORDERS: createdAt y updatedAt como UTC.
    // paidAt se interpreta como hora local de Lima.
    await queryRunner.query(`
      ALTER TABLE "orders"
      ALTER COLUMN "createdAt"
      TYPE timestamptz
      USING "createdAt" AT TIME ZONE 'UTC',
      ALTER COLUMN "updatedAt"
      TYPE timestamptz
      USING "updatedAt" AT TIME ZONE 'UTC',
      ALTER COLUMN "paidAt"
      TYPE timestamptz
      USING "paidAt" AT TIME ZONE 'America/Lima'
    `);

    // ORDER ITEMS.
    await queryRunner.query(`
      ALTER TABLE "order_items"
      ALTER COLUMN "createdAt"
      TYPE timestamptz
      USING "createdAt" AT TIME ZONE 'UTC',
      ALTER COLUMN "updatedAt"
      TYPE timestamptz
      USING "updatedAt" AT TIME ZONE 'UTC'
    `);

    // INVENTORY MOVEMENTS.
    await queryRunner.query(`
      ALTER TABLE "inventory_movements"
      ALTER COLUMN "createdAt"
      TYPE timestamptz
      USING "createdAt" AT TIME ZONE 'UTC'
    `);

    // RESTAURANT ORDERS.
    await queryRunner.query(`
      ALTER TABLE "restaurant_orders"
      ALTER COLUMN "createdAt"
      TYPE timestamptz
      USING "createdAt" AT TIME ZONE 'UTC'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revertir PAYMENTS.
    await queryRunner.query(`
      ALTER TABLE "payments"
      ALTER COLUMN "createdAt"
      TYPE timestamp
      USING "createdAt" AT TIME ZONE 'UTC'
    `);

    // Revertir ORDERS.
    await queryRunner.query(`
      ALTER TABLE "orders"
      ALTER COLUMN "createdAt"
      TYPE timestamp
      USING "createdAt" AT TIME ZONE 'UTC',
      ALTER COLUMN "updatedAt"
      TYPE timestamp
      USING "updatedAt" AT TIME ZONE 'UTC',
      ALTER COLUMN "paidAt"
      TYPE timestamp
      USING "paidAt" AT TIME ZONE 'America/Lima'
    `);

    // Revertir ORDER ITEMS.
    await queryRunner.query(`
      ALTER TABLE "order_items"
      ALTER COLUMN "createdAt"
      TYPE timestamp
      USING "createdAt" AT TIME ZONE 'UTC',
      ALTER COLUMN "updatedAt"
      TYPE timestamp
      USING "updatedAt" AT TIME ZONE 'UTC'
    `);

    // Revertir INVENTORY MOVEMENTS.
    await queryRunner.query(`
      ALTER TABLE "inventory_movements"
      ALTER COLUMN "createdAt"
      TYPE timestamp
      USING "createdAt" AT TIME ZONE 'UTC'
    `);

    // Revertir RESTAURANT ORDERS.
    await queryRunner.query(`
      ALTER TABLE "restaurant_orders"
      ALTER COLUMN "createdAt"
      TYPE timestamp
      USING "createdAt" AT TIME ZONE 'UTC'
    `);
  }
}
