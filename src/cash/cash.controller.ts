
import {
  Body,
  Controller,
  Get,
  Post,
  Query,
} from '@nestjs/common';

import {
  RequireActiveOrg,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';

import { CashService } from './cash.service.js';
import { OpenCashDto } from './dto/open-cash.dto.js';
import { CloseCashDto } from './dto/close-cash.dto.js';

@RequireActiveOrg()
@Controller('cash')
export class CashController {
  constructor(private readonly cashService: CashService) {}

  @Post('open')
  openCash(
    @Session() session: UserSession,
    @Body() dto: OpenCashDto,
  ) {
    return this.cashService.openCash(
      session.session.activeOrganizationId!,
      dto.amountCents,
    );
  }

  @Post('close')
  closeCash(
    @Session() session: UserSession,
    @Body() dto: CloseCashDto,
  ) {
    return this.cashService.closeCash(
      session.session.activeOrganizationId!,
      dto.countedCashCents,
    );
  }

  @Get('summary')
  getSummary(
    @Session() session: UserSession,
    @Query('date') date?: string,
  ) {
    return this.cashService.getSummary(
      session.session.activeOrganizationId!,
      date,
    );
  }

  @Get('movements')
  getMovements(
    @Session() session: UserSession,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.cashService.getMovements(
      session.session.activeOrganizationId!,
      date,
      Number(page ?? 1),
      Number(limit ?? 20),
    );
  }
}
