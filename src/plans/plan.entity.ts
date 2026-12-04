
import {
    Check,
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

export enum PlanType {
    STANDARD = 'standard',
    CUSTOM = 'custom',
}

@Entity('plans')
@Check(
    'CHK_plans_type_organization',
    `("type" = 'standard' AND "organizationId" IS NULL)
    OR ("type" = 'custom' AND "organizationId" IS NOT NULL)`,
)
@Index(
    'IDX_plans_organization',
    ['organizationId'],
)
export class Plan {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    // Identificador estable del plan.
    @Column({ type: 'varchar', length: 80, unique: true })
    code: string;

    // Plan estándar o personalizado.
    @Column({
        type: 'enum',
        enum: PlanType,
        enumName: 'plan_type_enum',
    })
    type: PlanType;

    // Solo los planes personalizados pertenecen a una organización.
    @Column({ type: 'text', nullable: true })
    organizationId: string | null;

    @Column({ type: 'boolean', default: true })
    isActive: boolean;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;
}
