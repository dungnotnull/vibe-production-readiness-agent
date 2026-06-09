/**
 * VIOLATION 1: Domain layer imports Infrastructure (BLOCKER)
 * Expected: layer-boundary-violation, domain-imports-infrastructure
 */

// src/domain/user/UserService.ts
import { UserRepository } from '../../infrastructure/database/UserRepository';
import { EmailService } from '../../infrastructure/email/EmailService';

export class UserService {
  constructor(
    private userRepo: UserRepository,
    private emailService: EmailService,
  ) {}

  async createUser(name: string, email: string): Promise<User> {
    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new Error('User already exists');
    }
    const user = new User(name, email);
    await this.userRepo.save(user);
    await this.emailService.sendWelcome(email);
    return user;
  }
}

class User {
  constructor(public name: string, public email: string) {}
}
