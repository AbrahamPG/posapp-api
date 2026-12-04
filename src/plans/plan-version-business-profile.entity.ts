
import {
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Column,
} from 'typeorm';

import { PlanVersion } from './plan-version.entity.js';
import { OperationProfile } from '../business-profile/business-profile.entity.js';

@Entity('plan_version_business_profiles')
@Index(
    'UQ_plan_version_business_profiles_version_profile',
    ['planVersionId', 'operationProfile'],
    { unique: true },
)
export class PlanVersionBusinessProfile {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid' })
    planVersionId: string;

    @ManyToOne(() => PlanVersion, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'planVersionId' })
    planVersion: PlanVersion;

    // Reutilizamos el ENUM existente de BusinessProfile.
    @Column({
        type: 'enum',
        enum: OperationProfile,
        enumName: 'operation_profile_enum',
    })
    operationProfile: OperationProfile;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;
}
