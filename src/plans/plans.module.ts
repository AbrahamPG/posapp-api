
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Plan } from './plan.entity.js';
import { PlanVersion } from './plan-version.entity.js';
import { PlanVersionFeature } from './plan-version-feature.entity.js';
import { PlanVersionLimit } from './plan-version-limit.entity.js';
import { PlanVersionBusinessProfile } from './plan-version-business-profile.entity.js';
import { PlansService } from './plans.service.js';
import { PlansAdminController } from './plans-admin.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Plan,
      PlanVersion,
      PlanVersionFeature,
      PlanVersionLimit,
      PlanVersionBusinessProfile,
    ]),
  ],
  controllers: [PlansAdminController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}
