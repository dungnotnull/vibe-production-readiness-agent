/**
 * CLEAN 3: Proper Infrastructure layer — implements domain interfaces
 */

// src/infrastructure/database/UserRepositoryImpl.ts
import type { IUserRepository } from '../../domain/user/User';
import { User } from '../../domain/user/User';
import { prisma } from './prisma-client';

export class UserRepositoryImpl implements IUserRepository {
  async findById(id: string): Promise<User | null> {
    const record = await prisma.user.findUnique({ where: { id } });
    if (!record) return null;
    return new User(record.id, record.name, record.email);
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await prisma.user.findUnique({ where: { email } });
    if (!record) return null;
    return new User(record.id, record.name, record.email);
  }

  async save(user: User): Promise<void> {
    await prisma.user.upsert({
      where: { id: user.id },
      update: { name: user.name, email: user.email },
      create: { id: user.id, name: user.name, email: user.email },
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.user.delete({ where: { id } });
  }
}
