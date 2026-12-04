import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
} from '@nestjs/common';

import {
  RequireActiveOrg,
  Session,
} from '@thallesp/nestjs-better-auth';

import type { UserSession } from '@thallesp/nestjs-better-auth';

import { BusinessLocationService } from './business-location.service.js';
import { UpdateBusinessLocationDto } from './dto/update-business-location.dto.js';

@RequireActiveOrg()
@Controller('business-profile/me/location')
export class BusinessLocationController {
  constructor(
    private readonly businessLocationService: BusinessLocationService,
  ) {}

  @Get()
  findMine(@Session() session: UserSession) {
    return this.businessLocationService.findMine(
      this.getTenantId(session),
    );
  }

  @Patch()
  update(
    @Body() dto: UpdateBusinessLocationDto,
    @Session() session: UserSession,
  ) {
    return this.businessLocationService.update(
      this.getTenantId(session),
      dto,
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
}
