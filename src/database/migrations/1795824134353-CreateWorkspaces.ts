
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateWorkspaces1795824134353
  implements MigrationInterface
{
  name = 'CreateWorkspaces1795824134353';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "organization_workspaces" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" text NOT NULL,
        "workspaceKey" character varying(40) NOT NULL,
        "isEnabled" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dc389695a97d8f0bc256c03e547"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_organization_workspaces_tenant_workspace"
      ON "organization_workspaces" ("tenantId", "workspaceKey")
    `);

    await queryRunner.query(`
      CREATE TABLE "member_workspace_settings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" text NOT NULL,
        "memberId" text NOT NULL,
        "accessMode" character varying(20) NOT NULL DEFAULT 'all',
        "primaryWorkspaceKey" character varying(40),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_89a9f61a9ba80e600a492be3730"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_member_workspace_settings_tenant_member"
      ON "member_workspace_settings" ("tenantId", "memberId")
    `);

    await queryRunner.query(`
      CREATE TABLE "member_workspace_access" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" text NOT NULL,
        "memberId" text NOT NULL,
        "workspaceKey" character varying(40) NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_03114104aa2c185b8ac9efa772d"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_member_workspace_access_tenant_member_workspace"
      ON "member_workspace_access" ("tenantId", "memberId", "workspaceKey")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "member_workspace_access"`);
    await queryRunner.query(`DROP TABLE "member_workspace_settings"`);
    await queryRunner.query(`DROP TABLE "organization_workspaces"`);
  }
}
