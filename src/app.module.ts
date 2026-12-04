import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { auth } from './core/auth/auth.js';
import { CategoryModule } from './catalog/categories/category.module.js'; 
import { ProductModule } from './catalog/products/product.module.js'; 
import { TablesModule } from './restaurant/tables/tables.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { BusinessProfileModule } from './business-profile/business-profile.module.js';
import { OrganizationModulesModule } from './organization-module/organization-module.module.js';
import { PublicBusinessesModule } from './public-businesses/public-businesses.module.js';
import { KitchenModule } from './restaurant/kitchen/kitchen.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { PlansModule } from './plans/plans.module.js';
import { CashModule } from './cash/cash.module.js';
import { SalesModule } from './sales/sales.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true
    }),
    RealtimeModule,
    SalesModule,
    CashModule,
    PlansModule,
    ReservationsModule,
    InventoryModule,
    KitchenModule,
    PublicBusinessesModule,
    OrdersModule,
    TablesModule,
    ProductModule,
    CategoryModule,
    BusinessProfileModule,
    OrganizationModulesModule,
    
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      autoLoadEntities: true,
      synchronize: false,

      // SSL para la conexión de producción con Supabase
    ssl:
      process.env.NODE_ENV === 'production'
        ? { rejectUnauthorized: false }
        : false,
    }),

    AuthModule.forRoot({
      auth
    }),

    DashboardModule,

  ],
  controllers: [AppController],
  providers: [AppService],

})
export class AppModule {}
