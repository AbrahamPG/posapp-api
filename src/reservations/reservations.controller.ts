
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  RequireActiveOrg,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';

import { ReservationsService } from './reservations.service.js';
import { CreateBusinessReservationDto } from './dto/create-business-reservation.dto.js';
import { UpdateReservationStatusDto } from './dto/update-reservation-status.dto.js';

@RequireActiveOrg()
@Controller('reservations')
export class ReservationsController {
  constructor(
    private readonly reservationsService: ReservationsService,
  ) {}

  @Post()
  create(
    @Session() session: UserSession,
    @Body() dto: CreateBusinessReservationDto,
  ) {
    return this.reservationsService.createForBusiness(
      dto,
      session.session.activeOrganizationId!,
    );
  }

  
  @Get()
  findAll(
    @Session() session: UserSession,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reservationsService.findAll(
      session.session.activeOrganizationId!,
      status,
      from,
      to,
    );
  }


  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.reservationsService.findOne(
      id,
      session.session.activeOrganizationId!,
    );
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
    @Body() dto: UpdateReservationStatusDto,
  ) {
    return this.reservationsService.updateStatus(
      id,
      session.session.activeOrganizationId!,
      dto.status,
    );
  }
}
