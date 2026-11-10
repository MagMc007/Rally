import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { orderCreationLimiter } from '../../middleware/rateLimit.js';
import * as orderController from './controller.js';
import {
  createOrderSchema,
  getOrderSchema,
  cancelOrderSchema,
  listOrdersSchema,
} from './validation.js';

export const ordersRouter = Router();

// Require authentication for all order operations
ordersRouter.use(requireAuth);

// 1. Create order and reserve inventory hold
ordersRouter.post(
  '/',
  orderCreationLimiter,
  validate(createOrderSchema),
  orderController.createOrder
);

// 2. List own orders with pagination and status filters
ordersRouter.get(
  '/',
  validate(listOrdersSchema),
  orderController.listOrders
);

// 3. Get order details by ID
ordersRouter.get(
  '/:id',
  validate(getOrderSchema),
  orderController.getOrderById
);

// 4. Cancel a pending order and release held stock
ordersRouter.post(
  '/:id/cancel',
  validate(cancelOrderSchema),
  orderController.cancelOrder
);

export default ordersRouter;
