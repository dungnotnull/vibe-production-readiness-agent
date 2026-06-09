/**
 * CLEAN 4: Proper Presentation layer — uses Application layer only
 */

// src/controllers/UserController.ts
import { Router, Request, Response, NextFunction } from 'express';
import { CreateUserUseCase } from '../../application/use-cases/CreateUserUseCase';
import type { IUserRepository } from '../../domain/user/User';
import type { IEmailService } from '../../application/ports/IEmailService';
import { logger } from '../utils/logger';

export function createUserRouter(
  userRepo: IUserRepository,
  emailService: IEmailService,
) {
  const router = Router();
  const createUserUseCase = new CreateUserUseCase(userRepo, emailService);

  router.post('/users', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await createUserUseCase.execute(req.body.name, req.body.email);
      res.status(201).json(user);
    } catch (error) {
      next(error); // Properly delegates to error handler — no raw error exposure
    }
  });

  return router;
}

// Centralized error handler
export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
  logger.error({ error: err.message, stack: err.stack, path: req.path });
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      correlationId: req.headers['x-request-id'],
    },
  });
}
