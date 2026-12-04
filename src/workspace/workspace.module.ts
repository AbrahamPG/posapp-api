
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { WorkspaceService } from './workspace.service.js';
import { WorkspaceController } from './workspace.controller.js';

import { OrganizationWorkspace } from './entities/organization-workspace.entity.js';
import { MemberWorkspaceSettings } from './entities/member-workspace-settings.entity.js';
import { MemberWorkspaceAccess } from './entities/member-workspace-access.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrganizationWorkspace,
      MemberWorkspaceSettings,
      MemberWorkspaceAccess,
    ]),
  ],
  controllers: [WorkspaceController],
  providers: [WorkspaceService],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
