
import { IsEnum } from 'class-validator';
import { PaymentMethod } from '../../payments/payment.entity.js';

export class PayOrderDto {
  @IsEnum(PaymentMethod)
  method: PaymentMethod;
}
