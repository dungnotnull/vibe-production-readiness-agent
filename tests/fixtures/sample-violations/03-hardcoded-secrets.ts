/**
 * VIOLATION 3: Hardcoded secrets (BLOCKER - SECURITY)
 * Expected: hardcoded-secret
 */

// src/config/database.ts

const DATABASE_URL = 'postgresql://admin:SuperSecret123@db.example.com:5432/mydb';
const API_KEY = 'sk-ant-api03-1234567890abcdef1234567890abcdef';
const JWT_SECRET = 'my-super-secret-jwt-key-2024';
const AWS_ACCESS_KEY = 'AKIAIOSFODNN7EXAMPLE';

export async function connectDatabase() {
  // SECURITY VIOLATION: hardcoded connection string with password
  const client = { url: DATABASE_URL };
  return client;
}

export async function callExternalApi() {
  // SECURITY VIOLATION: hardcoded API key
  const response = await fetch('https://api.example.com/data', {
    headers: { 'Authorization': `Bearer ${API_KEY}` },
  });
  return response;
}

export function generateToken(payload: object) {
  // SECURITY VIOLATION: hardcoded JWT secret
  const jwt = require('jsonwebtoken');
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}
