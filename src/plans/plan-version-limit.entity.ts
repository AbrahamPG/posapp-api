
import {
    Check,
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { PlanVersion } from './plan-version.entity.js';

@Entity('plan_version_limits')
@Check(
    'CHK_plan_version_limits_value',
    '"value" >= 0',
)
@Index(
    'UQ_plan_version_limits_version_key',
    ['planVersionId', 'limitKey'],
    { unique: true },
)
export class PlanVersionLimit {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid' })
    planVersionId: string;

    @ManyToOne(() => PlanVersion, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'planVersionId' })
    planVersion: PlanVersion;

    // Ejemplo: maxBusinessPhotos.
    @Column({ type: 'varchar', length: 100 })
    limitKey: string;

    @Column({ type: 'integer' })
    value: number;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;
}
