
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
} from '@nestjs/common';

import {
  RequireActiveOrg,
  Session,
} from '@thallesp/nestjs-better-auth';


import type { UserSession } from '@thallesp/nestjs-better-auth';
import {
  Body,
  Param,
  Put,
} from '@nestjs/common';

import { UpdateMemberWorkspaceConfigurationDto } from './dto/update-member-workspace-configuration.dto.js';

import { WorkspaceService } from './workspace.service.js';

@RequireActiveOrg()
@Controller('workspaces')
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
  ) {}

  @Get()
  getOrganizationWorkspaces(@Session() session: UserSession) {
    return this.workspaceService.getOrganizationWorkspaces(
      this.getTenantId(session),
    );
  }

  private getTenantId(session: UserSession): string {
    const tenantId = session.session.activeOrganizationId;

    if (!tenantId) {
      throw new BadRequestException(
        'Debes seleccionar una organización activa',
      );
    }

    return tenantId;
  }

  @Put('members/:memberId/access')
    updateMemberWorkspaceConfiguration(
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberWorkspaceConfigurationDto,
    @Session() session: UserSession,
    ) {
    return this.workspaceService.updateMemberWorkspaceConfiguration(
        this.getTenantId(session),
        session.user.id,
        memberId,
        dto.accessMode,
        dto.workspaceKeys,
        dto.primaryWorkspaceKey ?? null,
    );
    }

  @Get('members/:memberId/access')
    getMemberWorkspaceConfiguration(
    @Param('memberId') memberId: string,
    @Session() session: UserSession,
    ) {
    return this.workspaceService.getMemberWorkspaceConfiguration(
        this.getTenantId(session),
        memberId,
        session.user.id,
    );
    }


    @Delete('invitations/cleanable')
    clearAcceptedInvitations(@Session() session: UserSession) {
    return this.workspaceService.clearCleanableInvitations(
        this.getTenantId(session),
        session.user.id,
    );
    }
    
    @Get('me/access')
    getMyWorkspaceConfiguration(@Session() session: UserSession) {
      return this.workspaceService.getMyWorkspaceConfiguration(
        this.getTenantId(session),
        session.user.id,
      );
    }
}
