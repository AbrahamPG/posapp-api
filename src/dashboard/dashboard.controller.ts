
import {
  Controller,
  Get,
  Query,
} from '@nestjs/common';
import {
  RequireActiveOrg,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import { DashboardService } from './dashboard.service.js';

@RequireActiveOrg()
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
  ) {}

  @Get('summary')
  getSummary(
    @Query('from') from: string,
    @Query('to') to: string,
    @Session() session: UserSession,
  ) {
    return this.dashboardService.getSummary(
      session.session.activeOrganizationId!,
      from,
      to,
    );
  }

  
    @Get('overview')
    getOverview(
    @Query('month') month: string | undefined,
    @Session() session: UserSession,
    ) {
    return this.dashboardService.getOverview(
        session.session.activeOrganizationId!,
        month,
    );
    }


}
