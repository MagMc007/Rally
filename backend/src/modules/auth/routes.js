import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authController } from './controller.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, authController.getMe);

export default authRouter;
