
import { Controller, Get, Query } from '@nestjs/common';
import {
  RequireActiveOrg,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';

import { SalesService } from './sales.service.js';
import { FindSalesDto } from './dto/find-sales.dto.js';

@RequireActiveOrg()
@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Get()
  findAll(
    @Query() query: FindSalesDto,
    @Session() session: UserSession,
  ) {
    return this.salesService.findAll(
      session.session.activeOrganizationId!,
      query,
    );
  }
}
