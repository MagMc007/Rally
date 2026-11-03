import * as orderService from './service.js';

/**
 * Handles POST /api/orders
 * Creates a new order and reserves inventory for 10 minutes.
 */
export async function createOrder(req, res, next) {
  try {
    const order = await orderService.createOrder({
      userId: req.user.id,
      ticketTypeId: req.body.ticketTypeId,
      quantity: req.body.quantity,
      userEmail: req.user?.email,
      userName: req.user?.name,
      auditContext: req.auditContext,
    });

    res.status(201).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/orders
 * Retrieves all orders belonging to the authenticated user.
 */
export async function listOrders(req, res, next) {
  try {
    const { orders, meta } = await orderService.getUserOrders(req.user.id, req.query);

    res.status(200).json({
      success: true,
      data: orders,
      meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/orders/:id
 * Retrieves full details for an order owned by the user.
 */
export async function getOrderById(req, res, next) {
  try {
    const order = await orderService.getOrderById(req.params.id, req.user.id);

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/orders/:id/cancel
 * Cancels a pending order and restores its reserved inventory.
 */
export async function cancelOrder(req, res, next) {
  try {
    const result = await orderService.cancelOrder(
      req.params.id,
      req.user.id,
      req.auditContext
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  createOrder,
  listOrders,
  getOrderById,
  cancelOrder,
};
