
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { Order } from '../orders/order.entity.js';
import { Payment, PaymentMethod } from '../payments/payment.entity.js';
import { RestaurantOrder } from '../restaurant/restaurant-orders/restaurant-order.entity.js';
import { FindSalesDto } from './dto/find-sales.dto.js';

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,

    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,

    @InjectRepository(RestaurantOrder)
    private readonly restaurantOrdersRepository: Repository<RestaurantOrder>,
  ) {}

  async findAll(tenantId: string, query: FindSalesDto) {
    const from = new Date(query.from);
    const to = new Date(query.to);

    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from.getTime() >= to.getTime()
    ) {
      throw new BadRequestException('El rango de fechas no es válido');
    }

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);

    const baseQuery = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin(
        'payments',
        'payment',
        'payment.orderId = order.id AND payment.tenantId = order.tenantId',
      )
      .where('order.tenantId = :tenantId', { tenantId })
      .andWhere('order.paidAt IS NOT NULL')
      .andWhere('order.paidAt >= :from', { from })
      .andWhere('order.paidAt < :to', { to });

    // Resumen de todas las ventas del período, no solo de la página.
    const summaryRaw = await baseQuery
      .clone()
      .select('COUNT(order.id)', 'salesCount')
      .addSelect('COALESCE(SUM(order.totalCents), 0)', 'totalSalesCents')
      .getRawOne();

    const paymentTotals = await this.paymentsRepository
      .createQueryBuilder('payment')
      .innerJoin(
        Order,
        'order',
        'order.id = payment.orderId AND order.tenantId = payment.tenantId',
      )
      .select('payment.method', 'method')
      .addSelect('COALESCE(SUM(payment.amountCents), 0)', 'amountCents')
      .where('payment.tenantId = :tenantId', { tenantId })
      .andWhere('order.paidAt >= :from', { from })
      .andWhere('order.paidAt < :to', { to })
      .groupBy('payment.method')
      .getRawMany();

    const totalSalesCents = Number(summaryRaw?.totalSalesCents ?? 0);
    const salesCount = Number(summaryRaw?.salesCount ?? 0);

    const cashSalesCents = Number(
      paymentTotals.find((item) => item.method === PaymentMethod.CASH)?.amountCents ?? 0,
    );

    const yapeSalesCents = Number(
      paymentTotals.find((item) => item.method === PaymentMethod.YAPE)?.amountCents ?? 0,
    );

    // Listado paginado.
    const [orders, total] = await baseQuery
      .clone()
      .leftJoinAndSelect('order.items', 'item')
      .orderBy('order.paidAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const orderIds = orders.map((order) => order.id);

    const [payments, restaurantOrders] = orderIds.length
      ? await Promise.all([
          this.paymentsRepository.find({
            where: { tenantId, orderId: In(orderIds) },
          }),
          this.restaurantOrdersRepository.find({
            where: { tenantId, orderId: In(orderIds) },
            relations: { table: true },
          }),
        ])
      : [[], []];

    const paymentsByOrderId = new Map(
      payments.map((payment) => [payment.orderId, payment]),
    );

    const restaurantOrdersByOrderId = new Map(
      restaurantOrders.map((restaurantOrder) => [
        restaurantOrder.orderId,
        restaurantOrder,
      ]),
    );

    return {
      summary: {
        totalSalesCents,
        salesCount,
        averageTicketCents: salesCount
          ? Math.round(totalSalesCents / salesCount)
          : 0,
        cashSalesCents,
        yapeSalesCents,
      },

      data: orders.map((order) => {
        const payment = paymentsByOrderId.get(order.id);

        return {
          id: order.id,
          source: order.source,
          totalCents: order.totalCents,
          paidAt: order.paidAt,
          createdAt: order.createdAt,

          items: order.items.map((item) => ({
            id: item.id,
            productName: item.productName,
            unitPriceCents: item.unitPriceCents,
            quantity: item.quantity,
            subtotalCents: item.subtotalCents,
          })),

          payment: payment
            ? {
                id: payment.id,
                method: payment.method,
                amountCents: payment.amountCents,
                createdAt: payment.createdAt,
              }
            : null,

          table:
            restaurantOrdersByOrderId.get(order.id)?.table ?? null,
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
}
