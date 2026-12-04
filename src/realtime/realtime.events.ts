
export const REALTIME_EVENTS = {
  KITCHEN_ORDER_CREATED: "kitchen.order.created",
  KITCHEN_ORDER_STATUS_CHANGED: "kitchen.order.status_changed",
} as const;

export type KitchenOrderCreatedEvent = {
  ticketId: string;
  occurredAt: string;
};

export type KitchenOrderStatusChangedEvent = {
  ticketId: string;
  status: "PENDING" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";
  occurredAt: string;
};
