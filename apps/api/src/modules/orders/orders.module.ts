import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrdersEventsService } from './orders-events.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrdersEventsService],
  exports: [OrdersService, OrdersEventsService],
})
export class OrdersModule {}
