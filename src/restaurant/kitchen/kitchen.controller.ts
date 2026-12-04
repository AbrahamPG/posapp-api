import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  BadRequestException,
} from '@nestjs/common';

import {
  RequireActiveOrg,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';

import { KitchenService } from './kitchen.service.js';
import { UpdateKitchenOrderStatusDto } from './dto/update-kitchen-order-status.dto.js';
import { WorkspaceService } from '../../workspace/workspace.service.js';

@RequireActiveOrg()
@Controller('restaurant/kitchen/orders')
export class KitchenController {
  constructor(
    private readonly kitchenService: KitchenService,
    private readonly workspaceService: WorkspaceService,
  ) {}

  private async assertKitchenAccess(session: UserSession) {
    const tenantId = session.session.activeOrganizationId;

    if (!tenantId) {
      throw new BadRequestException(
        'No hay una organización activa',
      );
    }

    await this.workspaceService.assertWorkspaceAccess(
      tenantId,
      session.user.id,
      'kitchen',
    );

    return tenantId;
  }

  @Post(':orderId')
  sendToKitchen(
    @Param('orderId') orderId: string,
    @Session() session: UserSession,
  ) {
    return this.kitchenService.sendToKitchen(
      orderId,
      session.session.activeOrganizationId!,
    );
  }

  @Get()
  async findQueue(
    @Session() session: UserSession,
  ) {
    const tenantId = await this.assertKitchenAccess(session);

    return this.kitchenService.findQueue(tenantId);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateKitchenOrderStatusDto,
    @Session() session: UserSession,
  ) {
    const tenantId = await this.assertKitchenAccess(session);

    return this.kitchenService.updateStatus(
      id,
      tenantId,
      dto.status,
    );
  }
}