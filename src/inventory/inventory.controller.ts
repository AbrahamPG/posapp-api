
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';

import { InventoryService } from './inventory.service.js';
import { InitializeInventoryDto } from './dto/initialize-inventory.dto.js';
import { CreateInventoryMovementDto } from './dto/create-inventory-movement.dto.js';
import { UpdateMinimumStockDto } from './dto/update-minimum-stock.dto.js';

@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
  ) {}

  @Get('low-stock')
  findLowStock(@Session() session: UserSession) {
    return this.inventoryService.findLowStock(
      session.session.activeOrganizationId!,
    );
  }

  @Get()
  findAll(@Session() session: UserSession) {
    return this.inventoryService.findAll(
      session.session.activeOrganizationId!,
    );
  }

  @Get(':productId')
  findOne(
    @Param('productId') productId: string,
    @Session() session: UserSession,
  ) {
    return this.inventoryService.findOne(
      productId,
      session.session.activeOrganizationId!,
    );
  }

  @Post(':productId/initialize')
  initialize(
    @Param('productId') productId: string,
    @Body() dto: InitializeInventoryDto,
    @Session() session: UserSession,
  ) {
    return this.inventoryService.initialize(
      productId,
      dto,
      session.session.activeOrganizationId!,
    );
  }

  @Post(':productId/movements')
  createMovement(
    @Param('productId') productId: string,
    @Body() dto: CreateInventoryMovementDto,
    @Session() session: UserSession,
  ) {
    return this.inventoryService.createMovement(
      productId,
      dto,
      session.session.activeOrganizationId!,
    );
  }

  @Patch(':productId/minimum-stock')
  updateMinimumStock(
    @Param('productId') productId: string,
    @Body() dto: UpdateMinimumStockDto,
    @Session() session: UserSession,
  ) {
    return this.inventoryService.updateMinimumStock(
      productId,
      dto,
      session.session.activeOrganizationId!,
    );
  }
}
