import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'events';

export interface OrderRealtimeEvent {
  type: 'order.created' | 'order.status_updated';
  orderId?: string;
  externalOrderId?: string;
  orderNumber?: string;
  orderStatus?: string;
  paymentStatus?: string;
  at: string;
}

@Injectable()
export class OrdersEventsService {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(500);
  }

  emitOrderEvent(tenantId: string, event: Omit<OrderRealtimeEvent, 'at'>) {
    if (!tenantId) return;
    this.emitter.emit(`tenant:${tenantId}`, {
      ...event,
      at: new Date().toISOString(),
    } satisfies OrderRealtimeEvent);
  }

  subscribeTenant(tenantId: string, listener: (event: OrderRealtimeEvent) => void): () => void {
    const channel = `tenant:${tenantId}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }
}
