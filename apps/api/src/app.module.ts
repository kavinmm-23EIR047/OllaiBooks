import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { OrdersModule } from './modules/orders/orders.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { AdminBridgeModule } from './modules/admin-bridge/admin-bridge.module';
import { BusinessProfileModule } from './modules/business-profile/business-profile.module';
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthModule,
    SubscriptionsModule,
    BusinessProfileModule,
    IntegrationsModule,
    OrdersModule,
    AdminBridgeModule,
    WhatsAppModule,
    HealthModule,
  ],
})
export class AppModule {}
