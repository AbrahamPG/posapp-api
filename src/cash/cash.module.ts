import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Payment } from '../payments/payment.entity.js';
import { CashOpening } from './cash-opening.entity.js';
import { CashController } from './cash.controller.js';
import { CashService } from './cash.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Payment,
      CashOpening,
    ]),
  ],
  controllers: [CashController],
  providers: [CashService],
})
export class CashModule {}