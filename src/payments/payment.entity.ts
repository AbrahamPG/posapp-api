
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Order } from '../orders/order.entity.js'; 

export enum PaymentMethod {
  CASH = 'CASH',
  YAPE = 'YAPE',
}

@Entity('payments')
@Check('"amountCents" > 0')
@Check('"method" IN (\'CASH\', \'YAPE\')')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  tenantId: string;

  @Column({ type: 'uuid' })
  orderId: string;

  @OneToOne(() => Order)
  @JoinColumn({ name: 'orderId' })
  order: Order;

  @Column({ type: 'varchar', length: 20 })
  method: PaymentMethod;

  @Column({ type: 'integer' })
  amountCents: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
