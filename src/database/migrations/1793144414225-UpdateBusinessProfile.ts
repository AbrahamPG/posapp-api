import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateBusinessProfile1793144414225 implements MigrationInterface {
    name = 'UpdateBusinessProfile1793144414225'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
        ALTER TABLE "business_profile"
        ADD "latitude" double precision
        `);

        await queryRunner.query(`
        ALTER TABLE "business_profile"
        ADD "longitude" double precision
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
        ALTER TABLE "business_profile"
        DROP COLUMN "longitude"
        `);

        await queryRunner.query(`
        ALTER TABLE "business_profile"
        DROP COLUMN "latitude"
        `);
    }

}
