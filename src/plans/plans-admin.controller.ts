
import {
    Body,
    Controller,
    Param,
    Post,
    UseGuards,
} from '@nestjs/common';

import { ConfigurePlanFeaturesDto } from './dto/configure-plan-feature.dto.js'; 
import { SuperAdminGuard } from '../core/auth/guards/super-admin.guard.js';
import { CreatePlanDto } from './dto/create-plan.dto.js';
import { PlansService } from './plans.service.js';
import { ConfigurePlanLimitsDto } from './dto/configure-plan-limits.dto.js';
import { ConfigurePlanProfilesDto } from './dto/configure-plan-profiles.dto.js';
import { CreatePlanVersionDto } from './dto/create-plan-version.dto.js';

@Controller('admin/plans')
@UseGuards(SuperAdminGuard)
export class PlansAdminController {
  constructor(
    private readonly plansService: PlansService,
  ) {}

  @Post('standard')
  createStandardPlan(
    @Body() dto: CreatePlanDto,
  ) {
    return this.plansService.createStandardPlan(dto);
  }

  @Post('organizations/:organizationId/custom')
  createCustomPlan(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreatePlanDto,
  ) {
    return this.plansService.createCustomPlan(
      dto,
      organizationId,
    );
  }


    @Post('versions')
    createPlanVersion(
    @Body() dto: CreatePlanVersionDto,
    ) {
    return this.plansService.createPlanVersion(dto);
    }


    // Dentro de PlansAdminController:

    @Post('versions/:versionId/features')
    configurePlanFeatures(
    @Param('versionId') versionId: string,
    @Body() dto: ConfigurePlanFeaturesDto,
    ) {
    return this.plansService.configurePlanFeatures(
        versionId,
        dto,
    );
    }


    @Post('versions/:versionId/limits')
    configurePlanLimits(
    @Param('versionId') versionId: string,
    @Body() dto: ConfigurePlanLimitsDto,
    ) {
    return this.plansService.configurePlanLimits(
        versionId,
        dto,
    );
    }

    @Post('versions/:versionId/profiles')
    configurePlanProfiles(
    @Param('versionId') versionId: string,
    @Body() dto: ConfigurePlanProfilesDto,
    ) {
    return this.plansService.configurePlanProfiles(versionId, dto);
    }


    @Post('versions/:versionId/publish')
    publishPlanVersion(
    @Param('versionId') versionId: string,
    ) {
    return this.plansService.publishPlanVersion(versionId);
    }


}
