import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager, In,  } from 'typeorm';

import { Order, OrderSource, OrderStatus } from './order.entity.js';
import { OrderItem } from './order-item.entity.js';
import { Product } from '../catalog/products/product.entity.js'; 
import { Table } from '../restaurant/tables/table.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { FindOrdersDto, OrdersFilter } from './dto/find-orders.dto.js';
import { RestaurantOrder } from '../restaurant/restaurant-orders/restaurant-order.entity.js';
import { Payment, PaymentMethod } from '../payments/payment.entity.js';
import { KitchenService } from '../restaurant/kitchen/kitchen.service.js';
import { CashOpening } from '../cash/cash-opening.entity.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { AddOrderItemsDto } from './dto/add-order-items.dto.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly kitchenService: KitchenService,
    private readonly realtimeService: RealtimeService,
  ) {}

  
  async createOrder(
    dto: CreateOrderDto,
    tenantId: string,
    initialStatus: OrderStatus,
    associateTable: boolean,
    source: OrderSource
  ) {
    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const productRepo = manager.getRepository(Product);
      const tableRepo = manager.getRepository(Table);
      const restaurantOrderRepo = manager.getRepository(RestaurantOrder);

      // El catálogo público no puede asociar pedidos a mesas.
      if (!associateTable && dto.tableId) {
        throw new BadRequestException(
          'Los pedidos del catálogo no pueden asociarse a una mesa',
        );
      }

      const idempotencyKey = dto.idempotencyKey?.trim() || null;

      if (idempotencyKey) {
        const existingOrder = await orderRepo.findOne({
          where: { tenantId, idempotencyKey },
          relations: { items: true },
        });

        if (existingOrder) {
          return this.withRestaurantTable(manager, existingOrder);
        }
      }

      const productIds = [
        ...new Set(dto.items.map((item) => item.productId)),
      ];

      const [table, products] = await Promise.all([
        associateTable && dto.tableId
          ? tableRepo.findOne({
              where: { id: dto.tableId, tenantId },
            })
          : Promise.resolve(null),

        productRepo.find({
          where: { id: In(productIds), tenantId },
        }),
      ]);

      if (associateTable && dto.tableId && !table) {
        throw new NotFoundException('Mesa no encontrada');
      }

      const productsById = new Map(products.map((p) => [p.id, p]));
      const itemsToSave: Partial<OrderItem>[] = [];
      let totalCents = 0;

      for (const dtoItem of dto.items) {
        const product = productsById.get(dtoItem.productId);

        if (!product) {
          throw new NotFoundException(
            'Uno o más productos no existen o no pertenecen al negocio',
          );
        }

        if (product.agotado) {
          throw new BadRequestException(
            `El producto "${product.name}" está agotado`,
          );
        }

        const subtotalCents = product.priceCents * dtoItem.quantity;

        if (
          !Number.isSafeInteger(subtotalCents) ||
          !Number.isSafeInteger(totalCents + subtotalCents)
        ) {
          throw new BadRequestException('El total del pedido es demasiado grande');
        }

        totalCents += subtotalCents;

        itemsToSave.push({
          tenantId,
          product,
          productName: product.name,
          unitPriceCents: product.priceCents,
          quantity: dtoItem.quantity,
          subtotalCents,
        });
      }

      // La orden comercial ya no conoce la mesa.
      const order = orderRepo.create({
        tenantId,
        status: initialStatus,
        source,
        totalCents,
        idempotencyKey,
        items: itemsToSave as OrderItem[],
      });

      const savedOrder = await orderRepo.save(order);

      // Solo el flujo POS de restaurante crea esta asociación.
      if (associateTable && table) {
        const restaurantOrder = restaurantOrderRepo.create({
          tenantId,
          orderId: savedOrder.id,
          order: savedOrder,
          tableId: table.id,
          table,
        });

        await restaurantOrderRepo.save(restaurantOrder);
      }

      return this.withRestaurantTable(manager, savedOrder);
    });
  }

  private async withRestaurantTable(
    manager: EntityManager,
    order: Order,
  ) {
    const restaurantOrder = await manager
      .getRepository(RestaurantOrder)
      .findOne({
        where: {
          tenantId: order.tenantId,
          orderId: order.id,
        },
        relations: { table: true },
      });

    // Conservamos temporalmente la propiedad "table" en la respuesta
    // para no romper las pantallas que ya consumen ese formato.
    return {
      ...order,
      table: restaurantOrder?.table ?? null,
    };
  }

  async createPosOrder(dto: CreateOrderDto, tenantId: string){
    return this.createOrder(dto, tenantId , OrderStatus.OPEN, true, dto.tableId ? OrderSource.TABLE : OrderSource.COUNTER)
  }

  async createCatalogOrder(dto:CreateOrderDto, tenantId: string){
    return this.createOrder(dto, tenantId, OrderStatus.PENDING_CONFIRMATION, false, OrderSource.CATALOG)
  }
  
  async findOne(id: string, tenantId: string) {
    const order = await this.dataSource
      .getRepository(Order)
      .findOne({
        where: { id, tenantId },
        relations: {
          items: {
            product: true,
          },
        },
      });

    if (!order) {
      throw new NotFoundException("Orden no encontrada");
    }

    const orderWithTable = await this.withRestaurantTable(
      this.dataSource.manager,
      order,
    );

    const kitchenTickets = await this.kitchenService.findByOrder(
      order.id,
      tenantId,
    );

    return {
      ...orderWithTable,
      kitchenTickets,
    };
  } 

  async findAll(tenantId: string, query: FindOrdersDto) {
  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 10, 100);

  let statuses: OrderStatus[] | undefined;

  // El filtro de pestañas tiene prioridad sobre el filtro individual.
  if (query.filter === OrdersFilter.PENDING) {
    statuses = [OrderStatus.PENDING_CONFIRMATION];
  } else if (query.filter === OrdersFilter.ACTIVE) {
    statuses = [
      OrderStatus.OPEN,
      OrderStatus.PAYMENT_PENDING,
    ];
  } else if (query.filter === OrdersFilter.HISTORY) {
    statuses = [
      OrderStatus.PAID,
      OrderStatus.CANCELLED,
    ];
  } else if (query.status) {
    statuses = [query.status];
  }

  const where = {
    tenantId,
    ...(statuses ? { status: In(statuses) } : {}),
  };

  const [orders, total] = await this.dataSource
    .getRepository(Order)
    .findAndCount({
      where,
      relations: {
        items: true,
      },
      order: {
        createdAt: "DESC",
      },
      skip: (page - 1) * limit,
      take: limit,
    });

  const orderIds = orders.map((order) => order.id);

  const [restaurantOrders, payments] = orderIds.length
    ? await Promise.all([
        this.dataSource.getRepository(RestaurantOrder).find({
          where: {
            tenantId,
            orderId: In(orderIds),
          },
          relations: {
            table: true,
          },
        }),

        this.dataSource.getRepository(Payment).find({
          where: {
            tenantId,
            orderId: In(orderIds),
          },
        }),
      ])
    : [[], []];

  const restaurantOrdersByOrderId = new Map(
    restaurantOrders.map((restaurantOrder) => [
      restaurantOrder.orderId,
      restaurantOrder,
    ]),
  );

  const paymentsByOrderId = new Map(
    payments.map((payment) => [
      payment.orderId,
      payment,
    ]),
  );

  return {
    data: orders.map((order) => {
      const payment = paymentsByOrderId.get(order.id);

      return {
        ...order,
        table:
          restaurantOrdersByOrderId.get(order.id)?.table ?? null,
        payment: payment
          ? {
              id: payment.id,
              method: payment.method,
              amountCents: payment.amountCents,
              createdAt: payment.createdAt,
            }
          : null,
      };
    }),

    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

  async updateStatus(
    id: string,
    tenantId: string,
    status: OrderStatus,
  ) {
    if (status === OrderStatus.PAID) {
      throw new BadRequestException(
        'El pago debe registrarse mediante el endpoint de cobro',
      );
    }

    // Guardamos el ID para notificar únicamente después del commit.
    let createdKitchenTicketId: string | null = null;

    const savedOrder = await this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const paymentRepo = manager.getRepository(Payment);

      const order = await orderRepo.findOne({
        where: { id, tenantId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException('Orden no encontrada');
      }

      if (
        order.status === OrderStatus.PAID ||
        order.status === OrderStatus.CANCELLED
      ) {
        throw new BadRequestException(
          'No puedes modificar el estado de una orden finalizada',
        );
      }

      const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
        [OrderStatus.PENDING_CONFIRMATION]: [
          OrderStatus.OPEN,
          OrderStatus.CANCELLED,
        ],
        [OrderStatus.OPEN]: [
          OrderStatus.PAYMENT_PENDING,
          OrderStatus.CANCELLED,
        ],
        [OrderStatus.PAYMENT_PENDING]: [
          OrderStatus.OPEN,
          OrderStatus.CANCELLED,
        ],
        [OrderStatus.PAID]: [],
        [OrderStatus.CANCELLED]: [],
      };

      if (!allowedTransitions[order.status].includes(status)) {
        throw new BadRequestException(
          'Transición de estado no permitida',
        );
      }

      const payment = await paymentRepo.findOne({
        where: {
          tenantId,
          orderId: order.id,
        },
      });

      if (
        order.status === OrderStatus.PENDING_CONFIRMATION &&
        status === OrderStatus.OPEN &&
        !payment
      ) {
        throw new BadRequestException(
          'Debes confirmar el pago antes de aceptar este pedido',
        );
      }

      if (status === OrderStatus.CANCELLED && payment) {
        throw new BadRequestException(
          'No puedes cancelar un pedido pagado sin gestionar primero su devolución',
        );
      }

      const previousStatus = order.status;
      order.status = status;

      const savedOrder = await orderRepo.save(order);

      // Aceptación de un pedido procedente del catálogo.
      if (
        previousStatus === OrderStatus.PENDING_CONFIRMATION &&
        status === OrderStatus.OPEN &&
        order.source === OrderSource.CATALOG
      ) {
        const kitchenResult =
          await this.kitchenService.sendToKitchenInTransactionWithResult(
            manager,
            order.id,
            tenantId,
          );

        if (kitchenResult.created) {
          createdKitchenTicketId = kitchenResult.ticket.id;
        }
      }

      return savedOrder;
    });

    // La transacción principal ya terminó correctamente.
    if (createdKitchenTicketId) {
      this.realtimeService.emitKitchenOrderCreated(tenantId, {
        ticketId: createdKitchenTicketId,
        occurredAt: new Date().toISOString(),
      });
    }

    return savedOrder;
  }

  async cancelOrder(id:string, tenantId: string){
    return this.updateStatus(id,tenantId, OrderStatus.CANCELLED)
  }

  async addItems(
    orderId: string,
    tenantId: string,
    dto: Pick<CreateOrderDto, 'items'>,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const productRepo = manager.getRepository(Product);
      const itemRepo = manager.getRepository(OrderItem);

      // 1. Buscar y bloquear la cuenta existente.
      const order = await orderRepo.findOne({
        where: { id: orderId, tenantId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException('Orden no encontrada');
      }

      const existingPayment = await manager
        .getRepository(Payment)
        .findOne({
          where: {
            tenantId,
            orderId: order.id,
          },
        });

      if (existingPayment) {
        throw new BadRequestException(
          'No puedes agregar productos a una orden que ya fue pagada',
        );
      }

      // 2. Solo permitimos agregar productos a cuentas abiertas.
      if (order.status !== OrderStatus.OPEN) {
        throw new BadRequestException(
          'Solo puedes agregar productos a una orden abierta',
        );
      }

      if (!dto.items?.length) {
        throw new BadRequestException(
          'Debes agregar al menos un producto',
        );
      }

      // 3. Obtener los productos del mismo negocio.
      const productIds = [
        ...new Set(dto.items.map((item) => item.productId)),
      ];

      const products = await productRepo.find({
        where: {
          id: In(productIds),
          tenantId,
        },
      });

      const productsById = new Map(
        products.map((product) => [product.id, product]),
      );

      const newItems: OrderItem[] = [];
      let additionalTotalCents = 0;

      // 4. Crear únicamente las nuevas líneas.
      for (const dtoItem of dto.items) {
        if (
          !Number.isSafeInteger(dtoItem.quantity) ||
          dtoItem.quantity <= 0
        ) {
          throw new BadRequestException(
            'La cantidad debe ser un entero positivo',
          );
        }

        const product = productsById.get(dtoItem.productId);

        if (!product) {
          throw new NotFoundException(
            'Uno o más productos no existen o no pertenecen al negocio',
          );
        }

        if (product.agotado) {
          throw new BadRequestException(
            `El producto "${product.name}" está agotado`,
          );
        }

        const subtotalCents =
          product.priceCents * dtoItem.quantity;

        if (
          !Number.isSafeInteger(subtotalCents) ||
          !Number.isSafeInteger(
            additionalTotalCents + subtotalCents,
          ) ||
          !Number.isSafeInteger(
            order.totalCents +
              additionalTotalCents +
              subtotalCents,
          )
        ) {
          throw new BadRequestException(
            'El total de la orden es demasiado grande',
          );
        }

        additionalTotalCents += subtotalCents;

        newItems.push(
          itemRepo.create({
            tenantId,
            order,
            product,
            productName: product.name,
            unitPriceCents: product.priceCents,
            quantity: dtoItem.quantity,
            subtotalCents,
          }),
        );
      }

      // 5. Guardar las líneas nuevas sin reemplazar las anteriores.
      await itemRepo.save(newItems);

      // 6. Acumular el importe en la misma cuenta.
      order.totalCents += additionalTotalCents;
      await orderRepo.save(order);

      // 7. Devolver la cuenta actualizada con todos sus productos.
      const updatedOrder = await orderRepo.findOne({
        where: { id: order.id, tenantId },
        relations: {
          items: {
            product: true,
          },
        },
      });

      if (!updatedOrder) {
        throw new NotFoundException('Orden no encontrada');
      }

      return this.withRestaurantTable(manager, updatedOrder);
    });
  }

  
  async payOrder(
    id: string,
    tenantId: string,
    method: PaymentMethod,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const paymentRepo = manager.getRepository(Payment);
      const cashOpeningRepo = manager.getRepository(CashOpening);

      // 1. Validar método de pago.
      if (!Object.values(PaymentMethod).includes(method)) {
        throw new BadRequestException(
          'El método de pago no es válido',
        );
      }

      // 2. Bloquear la orden para evitar cobros concurrentes.
      const order = await orderRepo.findOne({
        where: { id, tenantId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException('Orden no encontrada');
      }

      if (order.status === OrderStatus.PAID) {
        throw new BadRequestException(
          'Esta orden ya fue pagada',
        );
      }

      if (
        order.status !== OrderStatus.PENDING_CONFIRMATION &&
        order.status !== OrderStatus.OPEN &&
        order.status !== OrderStatus.PAYMENT_PENDING
      ) {
        throw new BadRequestException(
          'La orden no está disponible para cobrar',
        );
      }

      if (
        !Number.isSafeInteger(order.totalCents) ||
        order.totalCents <= 0
      ) {
        throw new BadRequestException(
          'El total de la orden debe ser mayor que cero',
        );
      }

      // 3. Evitar pagos duplicados.
      const existingPayment = await paymentRepo.findOne({
        where: {
          tenantId,
          orderId: order.id,
        },
      });

      if (existingPayment) {
        throw new BadRequestException(
          'Esta orden ya tiene un pago registrado',
        );
      }

      // 4. Buscar y bloquear la caja del día.
      const businessDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      const cashOpening = await cashOpeningRepo.findOne({
        where: {
          tenantId,
          businessDate,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!cashOpening) {
        throw new BadRequestException(
          'Debes abrir la caja antes de registrar pagos',
        );
      }

      if (cashOpening.closedAt) {
        throw new BadRequestException(
          'La caja ya fue cerrada. No puedes registrar más pagos hoy',
        );
      }

      // 5. Registrar el pago.
      const payment = paymentRepo.create({
        tenantId,
        orderId: order.id,
        order,
        method,
        amountCents: order.totalCents,
      });

      const savedPayment = await paymentRepo.save(payment);

      // 6. Marcar fecha de pago sin alterar el estado operativo.
      order.paidAt = savedPayment.createdAt;

      const savedOrder = await orderRepo.save(order);

      return {
        order: savedOrder,
        payment: savedPayment,
      };
    });
  }

  async sendTableOrderToKitchen(
    tableId: string,
    dto: AddOrderItemsDto,
    tenantId: string,
  ) {
    const result = await this.dataSource.transaction(async (manager) => {
      const tableRepo = manager.getRepository(Table);
      const orderRepo = manager.getRepository(Order);
      const productRepo = manager.getRepository(Product);
      const itemRepo = manager.getRepository(OrderItem);
      const restaurantOrderRepo = manager.getRepository(RestaurantOrder);
      const paymentRepo = manager.getRepository(Payment);

      // 1. Bloqueamos la mesa para evitar crear dos cuentas simultáneas.
      const table = await tableRepo.findOne({
        where: {
          id: tableId,
          tenantId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!table) {
        throw new NotFoundException('Mesa no encontrada');
      }

      if (!dto.items?.length) {
        throw new BadRequestException(
          'Debes agregar al menos un producto',
        );
      }

      // 2. Buscamos las cuentas abiertas asociadas a esta mesa.
      const activeRestaurantOrders = await restaurantOrderRepo
        .createQueryBuilder('restaurantOrder')
        .innerJoinAndSelect('restaurantOrder.order', 'order')
        .where('restaurantOrder.tenantId = :tenantId', { tenantId })
        .andWhere('restaurantOrder.tableId = :tableId', { tableId })
        .andWhere('order.status = :status', {
          status: OrderStatus.OPEN,
        })
        .getMany();

      if (activeRestaurantOrders.length > 1) {
        throw new ConflictException(
          'La mesa tiene más de una cuenta abierta. Debes revisar las cuentas antes de continuar.',
        );
      }

      let order: Order;
      const existingRestaurantOrder = activeRestaurantOrders[0];

      // 3. Si ya existe una cuenta abierta, reutilizamos esa cuenta.
      if (existingRestaurantOrder) {
        order = existingRestaurantOrder.order;

        const existingPayment = await paymentRepo.findOne({
          where: {
            tenantId,
            orderId: order.id,
          },
        });

        if (existingPayment) {
          throw new BadRequestException(
            'No puedes agregar productos a una cuenta que ya tiene un pago registrado',
          );
        }
      } else {
        // 4. Si no existe, creamos una cuenta nueva.
        order = orderRepo.create({
          tenantId,
          status: OrderStatus.OPEN,
          source: OrderSource.TABLE,
          totalCents: 0,
        });

        order = await orderRepo.save(order);

        const restaurantOrder = restaurantOrderRepo.create({
          tenantId,
          orderId: order.id,
          order,
          tableId: table.id,
          table,
        });

        await restaurantOrderRepo.save(restaurantOrder);
      }

      // 5. Buscamos los productos pertenecientes al negocio.
      const productIds = [
        ...new Set(dto.items.map((item) => item.productId)),
      ];

      const products = await productRepo.find({
        where: {
          id: In(productIds),
          tenantId,
          isVisibleInCatalog: true,
        },
      });

      const productsById = new Map(
        products.map((product) => [product.id, product]),
      );

      const newItems: OrderItem[] = [];
      let additionalTotalCents = 0;

      // 6. Creamos exclusivamente las nuevas líneas de pedido.
      for (const dtoItem of dto.items) {
        if (
          !Number.isSafeInteger(dtoItem.quantity) ||
          dtoItem.quantity <= 0
        ) {
          throw new BadRequestException(
            'La cantidad debe ser un entero positivo',
          );
        }

        const product = productsById.get(dtoItem.productId);

        if (!product) {
          throw new NotFoundException(
            'Uno o más productos no existen, no pertenecen al negocio o no están publicados en el catálogo',
          );
        }

        if (product.agotado) {
          throw new BadRequestException(
            `El producto "${product.name}" está agotado`,
          );
        }

        const subtotalCents =
          product.priceCents * dtoItem.quantity;

        if (
          !Number.isSafeInteger(subtotalCents) ||
          !Number.isSafeInteger(
            additionalTotalCents + subtotalCents,
          ) ||
          !Number.isSafeInteger(
            order.totalCents +
              additionalTotalCents +
              subtotalCents,
          )
        ) {
          throw new BadRequestException(
            'El total de la orden es demasiado grande',
          );
        }

        additionalTotalCents += subtotalCents;

        newItems.push(
          itemRepo.create({
            tenantId,
            order,
            product,
            productName: product.name,
            unitPriceCents: product.priceCents,
            quantity: dtoItem.quantity,
            subtotalCents,
          }),
        );
      }

      // 7. Guardamos los nuevos productos y actualizamos la cuenta.
      await itemRepo.save(newItems);

      order.totalCents += additionalTotalCents;
      await orderRepo.save(order);

      // 8. Generamos una comanda con los productos aún no enviados.
      const kitchenResult =
        await this.kitchenService.sendToKitchenInTransactionWithResult(
          manager,
          order.id,
          tenantId,
        );

      // 9. Recuperamos la cuenta actualizada.
      const updatedOrder = await orderRepo.findOne({
        where: {
          id: order.id,
          tenantId,
        },
        relations: {
          items: {
            product: true,
          },
        },
      });

      if (!updatedOrder) {
        throw new NotFoundException('Orden no encontrada');
      }

      const orderWithTable = await this.withRestaurantTable(
        manager,
        updatedOrder,
      );

      return {
        order: orderWithTable,
        ticket: kitchenResult.ticket,
        ticketCreated: kitchenResult.created,
      };
    });

    // 10. El evento se emite después de confirmar la transacción.
    if (result.ticketCreated) {
      this.realtimeService.emitKitchenOrderCreated(tenantId, {
        ticketId: result.ticket.id,
        occurredAt: new Date().toISOString(),
      });
    }

    return result;
  }

  async findCurrentTableOrder(tableId: string, tenantId: string) {
    const restaurantOrder = await this.dataSource
      .getRepository(RestaurantOrder)
      .createQueryBuilder("restaurantOrder")
      .innerJoinAndSelect(
        "restaurantOrder.order",
        "order",
        "order.tenantId = restaurantOrder.tenantId",
      )
      .leftJoinAndSelect("order.items", "orderItem")
      .leftJoinAndSelect("orderItem.product", "product")
      .leftJoinAndSelect("restaurantOrder.table", "table")
      .where("restaurantOrder.tenantId = :tenantId", { tenantId })
      .andWhere("restaurantOrder.tableId = :tableId", { tableId })
      .andWhere("order.status = :status", {
        status: OrderStatus.OPEN,
      })
      .orderBy("order.createdAt", "DESC")
      .getOne();

    if (!restaurantOrder) {
      return null;
    }

    const order = restaurantOrder.order;

    const kitchenTickets = await this.kitchenService.findByOrder(
      order.id,
      tenantId,
    );

    return {
      ...order,
      table: restaurantOrder.table,
      kitchenTickets,
    };
  }

}
