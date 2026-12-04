
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReservations1793157404682
  implements MigrationInterface
{
  name = 'CreateReservations1793157404682';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "reservations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" character varying(20) NOT NULL,
        "businessProfileId" uuid NOT NULL,
        "tenantId" character varying NOT NULL,
        "productId" uuid NOT NULL,
        "customerName" character varying(120) NOT NULL,
        "customerPhone" character varying(30) NOT NULL,
        "customerEmail" character varying(254),
        "startAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "endAt" TIMESTAMP WITH TIME ZONE,
        "partySize" integer,
        "notes" text,
        "totalPriceCents" integer,
        "status" character varying(20) NOT NULL DEFAULT 'PENDING',
        "paymentStatus" character varying(20) NOT NULL DEFAULT 'UNPAID',
        "businessResponse" text,
        "confirmedAt" TIMESTAMP WITH TIME ZONE,
        "rejectedAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reservations" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_reservations_code" UNIQUE ("code"),
        CONSTRAINT "FK_reservations_business_profile"
          FOREIGN KEY ("businessProfileId")
          REFERENCES "business_profile"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "FK_reservations_organization"
          FOREIGN KEY ("tenantId")
          REFERENCES "organization"("id")
          ON DELETE CASCADE,
        CONSTRAINT "FK_reservations_product"
          FOREIGN KEY ("productId")
          REFERENCES "products"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "CHK_reservations_party_size"
          CHECK ("partySize" IS NULL OR "partySize" > 0),
        CONSTRAINT "CHK_reservations_end_after_start"
          CHECK ("endAt" IS NULL OR "endAt" > "startAt"),
        CONSTRAINT "CHK_reservations_total_price"
          CHECK ("totalPriceCents" IS NULL OR "totalPriceCents" >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_reservations_tenant_created"
      ON "reservations" ("tenantId", "createdAt")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_reservations_business"
      ON "reservations" ("businessProfileId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_reservations_business"
    `);

    await queryRunner.query(`
      DROP INDEX "IDX_reservations_tenant_created"
    `);

    await queryRunner.query(`
      DROP TABLE "reservations"
    `);
  }
}
