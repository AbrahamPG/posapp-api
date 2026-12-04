
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BusinessProfile } from './business-profile.entity.js';

import { BusinessProfileController } from './business-profile.controller.js';
import { BusinessLocationController } from './business-location.controller.js'; 

import { BusinessProfileService } from './business-profile.service.js';
import { BusinessLocationService } from './business-location.service.js'; 
import { WorkspaceModule } from '../workspace/workspace.module.js';

import { OrganizationModulesModule } from '../organization-module/organization-module.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessProfile]),
    OrganizationModulesModule,
    WorkspaceModule
  ],
  controllers: [
    BusinessProfileController,
    BusinessLocationController,
  ],
  providers: [
    BusinessProfileService,
    BusinessLocationService,
  ],
  exports: [
    BusinessProfileService,
    BusinessLocationService,
  ],
})
export class BusinessProfileModule {}
