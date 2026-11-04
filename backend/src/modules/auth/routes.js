import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authController } from './controller.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, authController.getMe);

authRouter.post('/session', authController.setSession);
authRouter.post('/logout', authController.logout);

export default authRouter;
