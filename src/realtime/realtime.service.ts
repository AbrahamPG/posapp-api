
import { Injectable } from "@nestjs/common";
import type { Server } from "socket.io";

import {
  REALTIME_EVENTS,
  type KitchenOrderCreatedEvent,
  type KitchenOrderStatusChangedEvent,
} from "./realtime.events.js";

@Injectable()
export class RealtimeService {
  private server?: Server;

  setServer(server: Server) {
    this.server = server;
  }

  private getKitchenRoom(tenantId: string) {
    return `organization:${tenantId}:workspace:kitchen`;
  }

  emitKitchenOrderCreated(
    tenantId: string,
    event: KitchenOrderCreatedEvent,
  ) {
    this.server
      ?.to(this.getKitchenRoom(tenantId))
      .emit(REALTIME_EVENTS.KITCHEN_ORDER_CREATED, event);
  }

  emitKitchenOrderStatusChanged(
    tenantId: string,
    event: KitchenOrderStatusChangedEvent,
  ) {
    this.server
      ?.to(this.getKitchenRoom(tenantId))
      .emit(REALTIME_EVENTS.KITCHEN_ORDER_STATUS_CHANGED, event);
  }
}
