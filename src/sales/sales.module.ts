
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from '../orders/order.entity.js';
import { Payment } from '../payments/payment.entity.js';
import { RestaurantOrder } from '../restaurant/restaurant-orders/restaurant-order.entity.js';

import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      Payment,
      RestaurantOrder,
    ]),
  ],
  controllers: [SalesController],
  providers: [SalesService],
  exports: [SalesService],
})
export class SalesModule {}
