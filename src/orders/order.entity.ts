
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { OrderItem } from './order-item.entity.js';

export enum OrderStatus {
  PENDING_CONFIRMATION = 'PENDING_CONFIRMATION',
  OPEN = 'OPEN',
  PAYMENT_PENDING = 'PAYMENT_PENDING',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
}

export enum OrderSource {
  CATALOG = 'CATALOG',
  TABLE = 'TABLE',
  WAITER = 'WAITER',
  COUNTER = 'COUNTER',
}

@Entity('orders')
@Unique(['tenantId', 'idempotencyKey'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenantId: string;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.OPEN,
  })
  status: OrderStatus;

  @Column({
    type: 'enum',
    enum: OrderSource,
    default: OrderSource.COUNTER,
  })
  source: OrderSource;

  @Column({ type: 'integer', default: 0 })
  totalCents: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  idempotencyKey: string | null;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
  })
  items: Relation<OrderItem[]>;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
