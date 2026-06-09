/**
 * VIOLATION 10: Domain entities with ORM decorators (BLOCKER - ARCHITECTURE)
 * Expected: domain-imports-framework, no-orm-in-domain
 */

// src/domain/product/Product.ts

// VIOLATION: ORM decorators in Domain entity
import { Entity, Column, PrimaryGeneratedColumn, ManyToOne } from 'typeorm';
import { Order } from '../../infrastructure/database/OrderEntity';

@Entity() // VIOLATION: @Entity is an Infrastructure concern
export class Product {
  @PrimaryGeneratedColumn() // VIOLATION: ORM decorator in Domain
  id: number;

  @Column() // VIOLATION: @Column is a persistence detail
  name: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 }) // VIOLATION: DB type details in Domain
  price: number;

  @ManyToOne(() => Order) // VIOLATION: ORM relationship in Domain
  order: Order;

  // This is anemic — all logic is in ProductService, not in the entity
  constructor(name: string, price: number) {
    this.name = name;
    this.price = price;
  }

  // No business logic methods — anemic domain model violation
}
