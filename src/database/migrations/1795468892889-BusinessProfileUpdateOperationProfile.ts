
import { MigrationInterface, QueryRunner } from "typeorm";

export class BusinessProfileUpdateOperationProfile1795468892889
    implements MigrationInterface {

    name = 'BusinessProfileUpdateOperationProfile1795468892889';

    public async up(queryRunner: QueryRunner): Promise<void> {

        // 1. Crear el ENUM de perfiles operativos.
        await queryRunner.query(`
            CREATE TYPE "public"."operation_profile_enum"
            AS ENUM ('hotel', 'restaurant', 'tourism', 'general')
        `);

        // 2. Añadir la nueva columna con valor predeterminado.
        await queryRunner.query(`
            ALTER TABLE "business_profile"
            ADD "operationProfile" "public"."operation_profile_enum"
            NOT NULL DEFAULT 'general'
        `);

        // 3. Convertir los valores anteriores de businessType.
        await queryRunner.query(`
            UPDATE "business_profile"
            SET "operationProfile" = CASE
                WHEN LOWER(TRIM("businessType")) = 'hotel'
                    THEN 'hotel'::"public"."operation_profile_enum"

                WHEN LOWER(TRIM("businessType")) IN (
                    'restaurante',
                    'restaurant',
                    'polleria',
                    'pollería',
                    'pizzeria',
                    'pizzería',
                    'cevicheria',
                    'cevichería'
                ) THEN 'restaurant'::"public"."operation_profile_enum"

                WHEN LOWER(TRIM("businessType")) IN (
                    'agencia de turismo',
                    'turismo',
                    'travel agency'
                ) THEN 'tourism'::"public"."operation_profile_enum"

                ELSE 'general'::"public"."operation_profile_enum"
            END
            WHERE "businessType" IS NOT NULL
        `);

        // 4. Eliminar la columna antigua después de migrar sus datos.
        await queryRunner.query(`
            ALTER TABLE "business_profile"
            DROP COLUMN "businessType"
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {

        // 1. Recuperar la columna anterior.
        await queryRunner.query(`
            ALTER TABLE "business_profile"
            ADD "businessType" character varying(50)
        `);

        // 2. Convertir los perfiles al formato anterior.
        await queryRunner.query(`
            UPDATE "business_profile"
            SET "businessType" = "operationProfile"::text
        `);

        // 3. Eliminar la nueva columna.
        await queryRunner.query(`
            ALTER TABLE "business_profile"
            DROP COLUMN "operationProfile"
        `);

        // 4. Eliminar el ENUM.
        await queryRunner.query(`
            DROP TYPE "public"."operation_profile_enum"
        `);
    }
}
