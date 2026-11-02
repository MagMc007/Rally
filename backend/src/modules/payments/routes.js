import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as paymentController from './controller.js';
import {
  initiatePaymentSchema,
  getPaymentSchema,
} from './validation.js';

export const paymentsRouter = Router();

// 1. Chapa Webhook callback (Signature verified; must be mounted before parameterised routes)
paymentsRouter.post(
  '/webhook',
  paymentController.handleWebhook
);

// 2. Initiate payment for a held order
paymentsRouter.post(
  '/',
  requireAuth,
  validate(initiatePaymentSchema),
  paymentController.initiatePayment
);

// 3. Retrieve payment details and status
paymentsRouter.get(
  '/:id',
  requireAuth,
  validate(getPaymentSchema),
  paymentController.getPaymentById
);

export default paymentsRouter;
