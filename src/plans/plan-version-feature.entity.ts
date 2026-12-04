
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
import type { FeatureValue } from '../features/feature.types.js';

@Entity('plan_version_features')
@Check(
    'CHK_plan_version_features_value',
    `jsonb_typeof("value") IN ('boolean', 'number')`,
)
@Index(
    'UQ_plan_version_features_version_key',
    ['planVersionId', 'featureKey'],
    { unique: true },
)
export class PlanVersionFeature {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid' })
    planVersionId: string;

    @ManyToOne(() => PlanVersion, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'planVersionId' })
    planVersion: PlanVersion;

    // Debe existir en FEATURE_CATALOG.
    @Column({ type: 'varchar', length: 100 })
    featureKey: string;

    // Puede ser booleano o numérico.
    @Column({ type: 'jsonb' })
    value: FeatureValue;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;
}
