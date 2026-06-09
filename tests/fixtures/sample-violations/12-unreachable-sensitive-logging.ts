/**
 * VIOLATION 12: Unreachable code + sensitive data logging (MEDIUM - LOGIC/SECURITY)
 * Expected: unreachable-code, sensitive-data-logged
 */

// src/application/services/PaymentService.ts

export class PaymentService {
  async processPayment(orderId: string, amount: number): Promise<boolean> {
    // VIOLATION: Logging sensitive payment data
    console.log(`Processing payment for order ${orderId}: amount=${amount}`);
    console.log(`Credit card on file: ${process.env.STRIPE_SECRET_KEY}`);

    const result = await this.chargeCard(amount);

    return true;

    // VIOLATION: Unreachable code after return
    const receipt = await this.generateReceipt(orderId);
    await this.sendReceipt(receipt);
    return false; // Never reached
  }

  // VIOLATION: Console.log in production code (multiple)
  async refund(transactionId: string): Promise<void> {
    console.log(`Refunding transaction: ${transactionId}`);
    console.log(`User password hash: ${process.env.ADMIN_PASSWORD}`);
    // Logic...
  }

  private async chargeCard(amount: number): Promise<boolean> {
    return true;
  }

  private async generateReceipt(orderId: string): Promise<string> {
    return `receipt-${orderId}`;
  }

  private async sendReceipt(receipt: string): Promise<void> {
    // ...
  }
}
