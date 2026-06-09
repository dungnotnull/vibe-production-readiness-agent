/**
 * CLEAN 1: Proper Clean Architecture — Domain layer with zero dependencies
 */

// src/domain/user/User.ts
export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  save(user: User): Promise<void>;
  delete(id: string): Promise<void>;
}

export class User {
  private constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly email: string,
  ) {}

  static create(name: string, email: string): User {
    if (!name || name.trim().length === 0) {
      throw new Error('Name is required');
    }
    if (!email || !email.includes('@')) {
      throw new Error('Valid email is required');
    }
    return new User(crypto.randomUUID(), name, email);
  }

  updateName(newName: string): User {
    if (!newName || newName.trim().length === 0) {
      throw new Error('Name is required');
    }
    return new User(this.id, newName, this.email);
  }
}
