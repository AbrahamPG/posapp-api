
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager, In } from 'typeorm';

import { Order, OrderStatus } from '../../orders/order.entity.js';
import { OrderItem } from '../../orders/order-item.entity.js';
import { RestaurantOrder } from '../restaurant-orders/restaurant-order.entity.js';

import {
  KitchenOrder,
  KitchenOrderStatus,
} from './kitchen-order.entity.js';

import { KitchenOrderItem } from './kitchen-order-item.entity.js';
import { RealtimeService } from '../../realtime/realtime.service.js';

@Injectable()
export class KitchenService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly realtimeService: RealtimeService,
  ) {}

  
  async sendToKitchen(orderId: string, tenantId: string) {
    // La transacción termina antes de emitir el evento.
    const result = await this.dataSource.transaction((manager) =>
      this.sendToKitchenInTransactionWithResult(
        manager,
        orderId,
        tenantId,
      ),
    );

    if (result.created) {
      this.realtimeService.emitKitchenOrderCreated(tenantId, {
        ticketId: result.ticket.id,
        occurredAt: new Date().toISOString(),
      });
    }

    return result.ticket;
  }

  async sendToKitchenInTransaction(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ) {
    const result = await this.sendToKitchenInTransactionWithResult(
      manager,
      orderId,
      tenantId,
    );

    return result.ticket;
  }

  async sendToKitchenInTransactionWithResult(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ): Promise<{
    ticket: ReturnType<KitchenService['formatKitchenTicket']>;
    created: boolean;
  }> {
    const orderRepo = manager.getRepository(Order);
      const orderItemRepo = manager.getRepository(OrderItem);
      const kitchenRepo = manager.getRepository(KitchenOrder);
      const kitchenItemRepo = manager.getRepository(KitchenOrderItem);

      // 1. Bloqueamos la orden para evitar envíos concurrentes.
      const order = await orderRepo.findOne({
        where: { id: orderId, tenantId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException('Orden no encontrada');
      }

      if (order.status !== OrderStatus.OPEN) {
        throw new BadRequestException(
          'Solo se pueden enviar a cocina órdenes abiertas',
        );
      }

      // 2. Obtenemos todas las líneas de la cuenta.
      const orderItems = await orderItemRepo.find({
        where: {
          tenantId,
          order: { id: orderId },
        },
        order: {
          createdAt: 'ASC',
          id: 'ASC',
        },
      });

      if (orderItems.length === 0) {
        throw new BadRequestException(
          'La orden no tiene productos para enviar a cocina',
        );
      }

      // 3. Identificamos las líneas que ya fueron enviadas.
      const sentItems = await kitchenItemRepo.find({
        where: {
          tenantId,
          orderItemId: In(orderItems.map((item) => item.id)),
        },
        select: {
          orderItemId: true,
        },
      });

      const sentItemIds = new Set(
        sentItems.map((item) => item.orderItemId),
      );

      const newItems = orderItems.filter(
        (item) => !sentItemIds.has(item.id),
      );

      // 4. Si no hay líneas nuevas, evitamos duplicar la comanda.
      if (newItems.length === 0) {
        const latestTicket = await kitchenRepo.findOne({
          where: { tenantId, orderId },
          order: { dispatchNumber: 'DESC' },
          relations: {
            order: true,
            items: { orderItem: true },
          },
        });

        if (!latestTicket) {
          throw new BadRequestException(
            'No hay productos nuevos para enviar a cocina',
          );
        }

        if (latestTicket.status === KitchenOrderStatus.CANCELLED) {
          throw new BadRequestException(
            'El último ticket fue cancelado y no hay productos nuevos para enviar',
          );
        }

        return {
          ticket: this.formatKitchenTicket(latestTicket),
          created: false,
        };
      }

      // 5. Calculamos el número de envío.
      const latestTicket = await kitchenRepo.findOne({
        where: { tenantId, orderId },
        order: { dispatchNumber: 'DESC' },
        select: {
          id: true,
          dispatchNumber: true,
        },
      });

      const dispatchNumber =
        (latestTicket?.dispatchNumber ?? 0) + 1;

      // 6. Creamos la comanda.
      const kitchenOrder = kitchenRepo.create({
        tenantId,
        orderId,
        order,
        dispatchNumber,
        status: KitchenOrderStatus.PENDING,
      });

      const savedTicket = await kitchenRepo.save(kitchenOrder);

      // 7. Asociamos únicamente los productos nuevos.
      const dispatchItems = newItems.map((orderItem) =>
        kitchenItemRepo.create({
          tenantId,
          kitchenOrderId: savedTicket.id,
          kitchenOrder: savedTicket,
          orderItemId: orderItem.id,
          orderItem,
        }),
      );

      await kitchenItemRepo.save(dispatchItems);

      // 8. Recuperamos la comanda completa.
      const result = await kitchenRepo.findOne({
        where: {
          id: savedTicket.id,
          tenantId,
        },
        relations: {
          order: true,
          items: { orderItem: true },
        },
      });

      if (!result) {
        throw new NotFoundException(
          'No se pudo recuperar el ticket de cocina',
        );
      }

      return {
        ticket: this.formatKitchenTicket(result),
        created: true,
      };
  } 

  async findByOrder(orderId: string, tenantId: string) {
    const tickets = await this.dataSource
      .getRepository(KitchenOrder)
      .find({
        where: {
          tenantId,
          orderId,
        },
        relations: {
          order: true,
          items: {
            orderItem: true,
          },
        },
        order: {
          dispatchNumber: "ASC",
        },
      });

    return tickets.map((ticket) => this.formatKitchenTicket(ticket));
  }

  async findQueue(tenantId: string) {
    // La cola carga las líneas de cada ticket, no todas las líneas
    // acumuladas en la cuenta.
    const kitchenOrders = await this.dataSource
      .getRepository(KitchenOrder)
      .createQueryBuilder('kitchen')
      .innerJoinAndSelect(
        'kitchen.order',
        'order',
        'order.tenantId = kitchen.tenantId',
      )
      .leftJoinAndSelect('kitchen.items', 'dispatchItem')
      .leftJoinAndSelect(
        'dispatchItem.orderItem',
        'orderItem',
      )
      .where('kitchen.tenantId = :tenantId', { tenantId })
      .andWhere('kitchen.status IN (:...statuses)', {
        statuses: [
          KitchenOrderStatus.PENDING,
          KitchenOrderStatus.PREPARING,
          KitchenOrderStatus.READY,
        ],
      })
      .orderBy('kitchen.sentAt', 'ASC')
      .addOrderBy('kitchen.dispatchNumber', 'ASC')
      .getMany();

    const orderIds = [
      ...new Set(kitchenOrders.map((item) => item.orderId)),
    ];

    const restaurantOrders = orderIds.length
      ? await this.dataSource.getRepository(RestaurantOrder).find({
          where: orderIds.map((orderId) => ({
            tenantId,
            orderId,
          })),
          relations: { table: true },
        })
      : [];

    const tableByOrderId = new Map(
      restaurantOrders.map((item) => [
        item.orderId,
        item.table,
      ]),
    );

    return kitchenOrders.map((item) => ({
      ...this.formatKitchenTicket(item),
      table: tableByOrderId.get(item.orderId) ?? null,
    }));
  }

  async updateStatus(
    id: string,
    tenantId: string,
    status: KitchenOrderStatus,
  ) {
    const updated = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(KitchenOrder);

      const kitchenOrder = await repo.findOne({
        where: { id, tenantId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!kitchenOrder) {
        throw new NotFoundException(
          'Preparación de cocina no encontrada',
        );
      }

      const transitions: Record<
        KitchenOrderStatus,
        KitchenOrderStatus[]
      > = {
        [KitchenOrderStatus.PENDING]: [
          KitchenOrderStatus.PREPARING,
          KitchenOrderStatus.CANCELLED,
        ],
        [KitchenOrderStatus.PREPARING]: [
          KitchenOrderStatus.READY,
          KitchenOrderStatus.CANCELLED,
        ],
        [KitchenOrderStatus.READY]: [
          KitchenOrderStatus.SERVED,
          KitchenOrderStatus.CANCELLED,
        ],
        [KitchenOrderStatus.SERVED]: [],
        [KitchenOrderStatus.CANCELLED]: [],
      };

      if (!transitions[kitchenOrder.status].includes(status)) {
        throw new BadRequestException(
          `No se permite pasar de ${kitchenOrder.status} a ${status}`,
        );
      }

      kitchenOrder.status = status;

      if (status === KitchenOrderStatus.READY) {
        kitchenOrder.readyAt = new Date();
      }

      if (status === KitchenOrderStatus.SERVED) {
        kitchenOrder.servedAt = new Date();
      }

      const saved = await repo.save(kitchenOrder);

      return repo.findOne({
        where: { id: saved.id, tenantId },
        relations: {
          order: true,
          items: { orderItem: true },
        },
      });
    });

    // La transacción ya fue confirmada.
    if (updated) {
      this.realtimeService.emitKitchenOrderStatusChanged(tenantId, {
        ticketId: updated.id,
        status: updated.status,
        occurredAt: new Date().toISOString(),
      });
    }

    return updated;
  }

  private formatKitchenTicket(ticket: KitchenOrder) {
    return {
      ...ticket,
      items: (ticket.items ?? []).map((dispatchItem) => ({
        ...dispatchItem.orderItem,
        kitchenOrderItemId: dispatchItem.id,
      })),
    };
  }
}
