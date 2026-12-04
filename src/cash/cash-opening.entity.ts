
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity('cash_openings')
@Unique('UQ_cash_openings_tenant_business_date', [
  'tenantId',
  'businessDate',
])
@Check('"amountCents" >= 0')
@Check('"countedCashCents" IS NULL OR "countedCashCents" >= 0')
@Check('"expectedCashCents" IS NULL OR "expectedCashCents" >= 0')
export class CashOpening {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  tenantId: string;

  @Column({ type: 'date' })
  businessDate: string;

  @Column({ type: 'integer' })
  amountCents: number;

  @CreateDateColumn({ type: 'timestamptz' })
  openedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @Column({ type: 'integer', nullable: true })
  expectedCashCents: number | null;

  @Column({ type: 'integer', nullable: true })
  countedCashCents: number | null;
}
