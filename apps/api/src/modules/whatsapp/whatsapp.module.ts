import { Module } from '@nestjs/common';
import { WhatsAppGatewayClient } from './whatsapp-gateway.client';
import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppService } from './whatsapp.service';

@Module({
  controllers: [WhatsAppController],
  providers: [WhatsAppService, WhatsAppGatewayClient],
})
export class WhatsAppModule {}
