/**
 * VIOLATION 8: SQL injection via string interpolation (BLOCKER - SECURITY)
 * Expected: sql-injection-risk
 */

// src/infrastructure/database/UserRepositoryImpl.ts

export class UserRepositoryImpl {
  constructor(private db: any) {}

  // VIOLATION: SQL injection via string interpolation
  async findByEmail(email: string) {
    const query = `SELECT * FROM users WHERE email = '${email}'`;
    return this.db.query(query);
  }

  // VIOLATION: SQL injection via template literal with user input
  async searchUsers(name: string, limit: number) {
    const query = `SELECT * FROM users WHERE name LIKE '%${name}%' LIMIT ${limit}`;
    return this.db.query(query);
  }

  // Correct way (parameterized query)
  async findById(id: string) {
    return this.db.query('SELECT * FROM users WHERE id = $1', [id]);
  }
}
