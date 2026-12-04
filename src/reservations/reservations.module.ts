
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BusinessProfile } from '../business-profile/business-profile.entity.js';
import { Product } from '../catalog/products/product.entity.js';
import { OrganizationModulesModule } from '../organization-module/organization-module.module.js';
import { Reservation } from './reservation.entity.js';
import { ReservationsService } from './reservations.service.js';
import { ReservationsController } from './reservations.controller.js'; 
import { PublicReservationsController } from './public-reservations.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Reservation,
      BusinessProfile,
      Product,
    ]),
    OrganizationModulesModule,
  ],
  controllers: [ReservationsController, PublicReservationsController],
  providers: [ReservationsService],
  exports: [ReservationsService],
})
export class ReservationsModule {}
