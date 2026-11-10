import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { authController } from './controller.js';
import { signupSchema, loginSchema } from './validation.js';

export const authRouter = Router();

authRouter.post('/signup', authLimiter, validate({ body: signupSchema }), authController.signup);
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);
authRouter.post('/refresh', authLimiter, authController.refresh);
authRouter.get('/me', requireAuth, authController.getMe);
authRouter.post('/session', authController.setSession);
authRouter.post('/logout', authController.logout);

export default authRouter;
