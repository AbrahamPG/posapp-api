
import {
    Check,
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { Plan } from './plan.entity.js';

export enum PlanVersionStatus {
    DRAFT = 'draft',
    PUBLISHED = 'published',
    RETIRED = 'retired',
}

@Entity('plan_versions')
@Check(
    'CHK_plan_versions_version',
    '"version" >= 1',
)
@Check(
    'CHK_plan_versions_price',
    '"priceCents" >= 0',
)
@Check(
    'CHK_plan_versions_billing_period',
    '"billingPeriodDays" >= 1',
)
@Index(
    'UQ_plan_versions_plan_version',
    ['planId', 'version'],
    { unique: true },
)
export class PlanVersion {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid' })
    planId: string;

    @ManyToOne(() => Plan, {
        onDelete: 'RESTRICT',
    })
    @JoinColumn({ name: 'planId' })
    plan: Plan;

    @Column({ type: 'integer' })
    version: number;

    @Column({ type: 'varchar', length: 100 })
    name: string;

    @Column({ type: 'text', nullable: true })
    description: string | null;

    // Precio expresado en céntimos.
    // Ejemplo: S/ 59.90 = 5990.
    @Column({ type: 'integer' })
    priceCents: number;

    @Column({ type: 'varchar', length: 3, default: 'PEN' })
    currencyCode: string;

    // Duración comercial del período.
    @Column({ type: 'integer' })
    billingPeriodDays: number;

    @Column({
        type: 'enum',
        enum: PlanVersionStatus,
        enumName: 'plan_version_status_enum',
        default: PlanVersionStatus.DRAFT,
    })
    status: PlanVersionStatus;

    @Column({ type: 'timestamptz', nullable: true })
    publishedAt: Date | null;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;
}
