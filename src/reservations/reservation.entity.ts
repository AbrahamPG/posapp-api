
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW';

export type ReservationPaymentStatus =
  | 'UNPAID'
  | 'DEPOSIT_PENDING'
  | 'PARTIALLY_PAID'
  | 'PAID';

@Entity('reservations')
@Index('IDX_reservations_tenant_created', ['tenantId', 'createdAt'])
@Index('IDX_reservations_tenant_start', ['tenantId', 'startAt'])
@Index('IDX_reservations_business', ['businessProfileId'])
export class Reservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  code: string;

  @Column({ type: 'uuid' })
  businessProfileId: string;

  @Column({ type: 'varchar' })
  tenantId: string;

  @Column({ type: 'uuid', nullable: true })
  productId: string | null;

  @Column({ type: 'varchar', length: 120 })
  customerName: string;

  @Column({ type: 'varchar', length: 30 })
  customerPhone: string;

  @Column({ type: 'varchar', length: 254, nullable: true })
  customerEmail: string | null;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  endAt: Date | null;

  @Column({ type: 'integer', nullable: true })
  partySize: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  // Precio acordado, en céntimos, no el precio actual del catálogo.
  @Column({ type: 'integer', nullable: true })
  totalPriceCents: number | null;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'PENDING',
  })
  status: ReservationStatus;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'UNPAID',
  })
  paymentStatus: ReservationPaymentStatus;

  @Column({ type: 'text', nullable: true })
  businessResponse: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  rejectedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
