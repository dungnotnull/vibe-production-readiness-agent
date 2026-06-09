/**
 * CLEAN 2: Proper Application layer — uses domain interfaces, no infrastructure
 */

// src/application/use-cases/CreateUserUseCase.ts
import { User } from '../../domain/user/User';
import type { IUserRepository } from '../../domain/user/User';
import type { IEmailService } from '../ports/IEmailService';

export class CreateUserUseCase {
  constructor(
    private userRepo: IUserRepository,
    private emailService: IEmailService,
  ) {}

  async execute(name: string, email: string): Promise<User> {
    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new Error('User already exists');
    }

    const user = User.create(name, email);
    await this.userRepo.save(user);
    await this.emailService.sendWelcome(email);
    return user;
  }
}
