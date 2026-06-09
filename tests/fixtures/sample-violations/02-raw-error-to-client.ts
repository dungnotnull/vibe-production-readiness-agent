/**
 * VIOLATION 2: Raw error exposed to client (BLOCKER - SECURITY)
 * Expected: raw-error-to-client
 */

// src/controllers/userController.ts
import { Router, Request, Response } from 'express';

const router = Router();

router.post('/users', async (req: Request, res: Response) => {
  try {
    const user = await createUser(req.body);
    res.json(user);
  } catch (err) {
    res.json(err);
  }
});

router.get('/users/:id', async (req: Request, res: Response) => {
  try {
    const user = await getUser(req.params.id);
    if (!user) {
      res.json({ error: 'Not found' });
      return;
    }
    res.json(user);
  } catch (error) {
    res.send(error.stack);
  }
});

async function createUser(data: any): Promise<any> { return data; }
async function getUser(id: string): Promise<any> { return { id }; }

export { router };
