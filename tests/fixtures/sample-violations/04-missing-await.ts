/**
 * VIOLATION 4: Missing await on async calls (HIGH - LOGIC)
 * Expected: missing-await
 */

// src/application/use-cases/CreateOrderUseCase.ts

import { OrderRepository } from '../repositories/IOrderRepository';
import { PaymentService } from '../services/PaymentService';
import { NotificationService } from '../services/NotificationService';

export class CreateOrderUseCase {
  constructor(
    private orderRepo: OrderRepository,
    private paymentService: PaymentService,
    private notificationService: NotificationService,
  ) {}

  async execute(orderData: any): Promise<any> {
    const order = await this.orderRepo.create(orderData);

    // BUG: Missing await — paymentResult is a Promise, not the resolved value
    const paymentResult = this.paymentService.processPayment(order);

    if (paymentResult.success) {
      // This comparison will always be truthy because paymentResult is a Promise object
      await this.orderRepo.updateStatus(order.id, 'PAID');
    }

    // BUG: Missing await — notification may not be sent before response
    this.notificationService.sendOrderConfirmation(order);

    return order;
  }
}
