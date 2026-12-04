
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPaymentsAndYapeQr1793133017550
  implements MigrationInterface
{
  name = 'AddPaymentsAndYapeQr1793133017550';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Fecha en que se completó el pago.
    await queryRunner.query(`
      ALTER TABLE "orders"
      ADD "paidAt" TIMESTAMP
    `);

    // URL de la imagen del QR de Yape del negocio.
    await queryRunner.query(`
      ALTER TABLE "business_profile"
      ADD "yapeQrImageUrl" text
    `);

    // Registro de pagos: un pago por orden.
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" character varying NOT NULL,
        "orderId" uuid NOT NULL,
        "method" character varying(20) NOT NULL,
        "amountCents" integer NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

        CONSTRAINT "PK_payments"
          PRIMARY KEY ("id"),

        CONSTRAINT "UQ_payments_orderId"
          UNIQUE ("orderId"),

        CONSTRAINT "CHK_payments_method"
          CHECK ("method" IN ('CASH', 'YAPE')),

        CONSTRAINT "CHK_payments_amountCents"
          CHECK ("amountCents" > 0),

        CONSTRAINT "FK_payments_order"
          FOREIGN KEY ("orderId")
          REFERENCES "orders"("id")
          ON DELETE RESTRICT
          ON UPDATE NO ACTION
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "payments"
    `);

    await queryRunner.query(`
      ALTER TABLE "business_profile"
      DROP COLUMN "yapeQrImageUrl"
    `);

    await queryRunner.query(`
      ALTER TABLE "orders"
      DROP COLUMN "paidAt"
    `);
  }
}
