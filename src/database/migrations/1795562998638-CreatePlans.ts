import { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePlans1795562998638 implements MigrationInterface {
    name = 'CreatePlans1795562998638'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."plan_type_enum" AS ENUM('standard', 'custom')`);
        await queryRunner.query(`CREATE TABLE "plans" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(80) NOT NULL, "type" "public"."plan_type_enum" NOT NULL, "organizationId" text, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_95f7ef3fc4c31a3545b4d825dd4" UNIQUE ("code"), CONSTRAINT "CHK_plans_type_organization" CHECK (("type" = 'standard' AND "organizationId" IS NULL)
    OR ("type" = 'custom' AND "organizationId" IS NOT NULL)), CONSTRAINT "PK_3720521a81c7c24fe9b7202ba61" PRIMARY KEY ("id"))`);
        await queryRunner.query(`
            ALTER TABLE "plans"
            ADD CONSTRAINT "FK_plans_organization"
            FOREIGN KEY ("organizationId")
            REFERENCES "organization"("id")
            ON DELETE CASCADE
            ON UPDATE NO ACTION
        `);
        await queryRunner.query(`CREATE INDEX "IDX_plans_organization" ON "plans"  ("organizationId") `);
        await queryRunner.query(`CREATE TYPE "public"."plan_version_status_enum" AS ENUM('draft', 'published', 'retired')`);
        await queryRunner.query(`CREATE TABLE "plan_versions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "planId" uuid NOT NULL, "version" integer NOT NULL, "name" character varying(100) NOT NULL, "description" text, "priceCents" integer NOT NULL, "currencyCode" character varying(3) NOT NULL DEFAULT 'PEN', "billingPeriodDays" integer NOT NULL, "status" "public"."plan_version_status_enum" NOT NULL DEFAULT 'draft', "publishedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_plan_versions_billing_period" CHECK ("billingPeriodDays" >= 1), CONSTRAINT "CHK_plan_versions_price" CHECK ("priceCents" >= 0), CONSTRAINT "CHK_plan_versions_version" CHECK ("version" >= 1), CONSTRAINT "PK_dd2f605d45f2679a86a7c1c5b20" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_plan_versions_plan_version" ON "plan_versions"  ("planId", "version") `);
        await queryRunner.query(`CREATE TABLE "plan_version_features" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "planVersionId" uuid NOT NULL, "featureKey" character varying(100) NOT NULL, "value" jsonb NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_plan_version_features_value" CHECK (jsonb_typeof("value") IN ('boolean', 'number')), CONSTRAINT "PK_e704c82384e637b4be6018a99f4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_plan_version_features_version_key" ON "plan_version_features"  ("planVersionId", "featureKey") `);
        await queryRunner.query(`CREATE TABLE "plan_version_limits" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "planVersionId" uuid NOT NULL, "limitKey" character varying(100) NOT NULL, "value" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_plan_version_limits_value" CHECK ("value" >= 0), CONSTRAINT "PK_19644707ef9a6071307676f302e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_plan_version_limits_version_key" ON "plan_version_limits"  ("planVersionId", "limitKey") `);
        await queryRunner.query(`CREATE TABLE "plan_version_business_profiles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "planVersionId" uuid NOT NULL, "operationProfile" "public"."operation_profile_enum" NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_254d446b3b401f95d439ccbfdbc" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_plan_version_business_profiles_version_profile" ON "plan_version_business_profiles"  ("planVersionId", "operationProfile") `);
        await queryRunner.query(`ALTER TABLE "plan_versions" ADD CONSTRAINT "FK_0e68d2357193d2668727c848dee" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "plan_version_features" ADD CONSTRAINT "FK_92f59900782ad89a342d83b67b0" FOREIGN KEY ("planVersionId") REFERENCES "plan_versions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "plan_version_limits" ADD CONSTRAINT "FK_84986d9ed07f89033149e15b2fa" FOREIGN KEY ("planVersionId") REFERENCES "plan_versions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "plan_version_business_profiles" ADD CONSTRAINT "FK_c2fd7df4efea4392e2c220ecbc6" FOREIGN KEY ("planVersionId") REFERENCES "plan_versions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "plan_version_business_profiles" DROP CONSTRAINT "FK_c2fd7df4efea4392e2c220ecbc6"`);
        await queryRunner.query(`ALTER TABLE "plan_version_limits" DROP CONSTRAINT "FK_84986d9ed07f89033149e15b2fa"`);
        await queryRunner.query(`ALTER TABLE "plan_version_features" DROP CONSTRAINT "FK_92f59900782ad89a342d83b67b0"`);
        await queryRunner.query(`ALTER TABLE "plan_versions" DROP CONSTRAINT "FK_0e68d2357193d2668727c848dee"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_plan_version_business_profiles_version_profile"`);
        await queryRunner.query(`DROP TABLE "plan_version_business_profiles"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_plan_version_limits_version_key"`);
        await queryRunner.query(`DROP TABLE "plan_version_limits"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_plan_version_features_version_key"`);
        await queryRunner.query(`DROP TABLE "plan_version_features"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_plan_versions_plan_version"`);
        await queryRunner.query(`DROP TABLE "plan_versions"`);
        await queryRunner.query(`DROP TYPE "public"."plan_version_status_enum"`);
        await queryRunner.query(`
            ALTER TABLE "plans"
            DROP CONSTRAINT "FK_plans_organization"
        `);
        await queryRunner.query(`DROP INDEX "public"."IDX_plans_organization"`);
        await queryRunner.query(`DROP TABLE "plans"`);
        await queryRunner.query(`DROP TYPE "public"."plan_type_enum"`);
    }

}
