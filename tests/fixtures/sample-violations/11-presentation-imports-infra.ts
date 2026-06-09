/**
 * VIOLATION 11: Presentation layer importing Infrastructure directly (HIGH - ARCHITECTURE)
 * Expected: presentation-imports-infrastructure
 */

// src/controllers/OrderController.ts
import { Router, Request, Response } from 'express';

// VIOLATION: Controller (Presentation) imports Database (Infrastructure) directly
import { OrderRepositoryImpl } from '../../infrastructure/database/OrderRepositoryImpl';
import { PaymentGatewayImpl } from '../../infrastructure/payment/PaymentGatewayImpl';
import { EmailServiceImpl } from '../../infrastructure/email/EmailServiceImpl';

const router = Router();

router.post('/orders', async (req: Request, res: Response) => {
  // VIOLATION: Controller directly instantiates infrastructure
  const orderRepo = new OrderRepositoryImpl();
  const paymentGateway = new PaymentGatewayImpl();
  const emailService = new EmailServiceImpl();

  try {
    const order = await orderRepo.create(req.body);
    await paymentGateway.charge(order.total);
    await emailService.sendConfirmation(order);
    res.json(order);
  } catch (error) {
    // Also VIOLATION: raw error to client
    res.json(error);
  }
});

export { router };
