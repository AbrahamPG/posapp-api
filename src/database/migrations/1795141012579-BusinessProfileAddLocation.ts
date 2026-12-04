
import { MigrationInterface, QueryRunner } from "typeorm";

export class BusinessProfileAddLocation1795141012579
  implements MigrationInterface
{
  name = "BusinessProfileAddLocation1795141012579";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Crear la nueva columna JSONB.
    await queryRunner.query(`
      ALTER TABLE "business_profile"
      ADD "location" jsonb
    `);

    // 2. Migrar los datos existentes a la nueva estructura.
    await queryRunner.query(`
      UPDATE "business_profile"
      SET "location" = jsonb_build_object(
        'countryCode', NULL,
        'department', NULL,
        'province', NULL,
        'district', NULL,
        'locality', NULL,
        'address', "address",
        'latitude', "latitude",
        'longitude', "longitude"
      )
      WHERE
        "address" IS NOT NULL
        OR "latitude" IS NOT NULL
        OR "longitude" IS NOT NULL
    `);

    // 3. Eliminar las columnas antiguas solo después de copiar sus datos.
    await queryRunner.query(`
      ALTER TABLE "business_profile"
      DROP COLUMN "address"
    `);

    await queryRunner.query(`
      ALTER TABLE "business_profile"
      DROP COLUMN "latitude"
    `);

    await queryRunner.query(`
      ALTER TABLE "business_profile"
      DROP COLUMN "longitude"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 1. Restaurar las columnas originales.
    await queryRunner.query(`
      ALTER TABLE "business_profile"
      ADD "address" text
    `);

    await queryRunner.query(`
      ALTER TABLE "business_profile"
      ADD "latitude" double precision
    `);

    await queryRunner.query(`
      ALTER TABLE "business_profile"
      ADD "longitude" double precision
    `);

    // 2. Recuperar los datos desde JSONB.
    await queryRunner.query(`
      UPDATE "business_profile"
      SET
        "address" = "location" ->> 'address',
        "latitude" = NULLIF("location" ->> 'latitude', '')::double precision,
        "longitude" = NULLIF("location" ->> 'longitude', '')::double precision
      WHERE "location" IS NOT NULL
    `);

    // 3. Eliminar la columna nueva.
    await queryRunner.query(`
      ALTER TABLE "business_profile"
      DROP COLUMN "location"
    `);
  }
}
