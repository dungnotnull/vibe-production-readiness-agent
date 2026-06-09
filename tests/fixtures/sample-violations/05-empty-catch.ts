/**
 * VIOLATION 5: Empty catch blocks / silent error swallowing (HIGH - LOGIC)
 * Expected: empty-catch, silent-error-swallow
 */

// src/application/services/UserService.ts

import { UserRepository } from '../repositories/IUserRepository';

export class UserService {
  constructor(private userRepo: UserRepository) {}

  async deleteUser(userId: string): Promise<void> {
    try {
      await this.userRepo.delete(userId);
    } catch (e) {
      // VIOLATION: Empty catch block — error silently swallowed
    }
  }

  async updateUserEmail(userId: string, email: string): Promise<void> {
    try {
      await this.userRepo.updateEmail(userId, email);
    } catch (e) {
      // VIOLATION: Only a comment, error effectively swallowed
      // TODO: handle this later
    }
  }

  async getUser(userId: string): Promise<any> {
    try {
      return await this.userRepo.findById(userId);
    } catch (error) {
      // At least this one logs, but doesn't rethrow — caller won't know it failed
      console.log(error);
    }
  }
}
