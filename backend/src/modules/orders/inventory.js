import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

/**
 * Reserves inventory for a ticket tier within an active database transaction.
 * Assumes a row lock (FOR UPDATE) has already been acquired by the caller.
 *
 * @param {object} tx Prisma transaction client
 * @param {string} ticketTypeId UUID of the ticket type
 * @param {number} quantity Number of tickets to reserve
 * @returns {Promise<object>} Updated ticket type record
 */
export async function reserve(tx, ticketTypeId, quantity) {
  if (!quantity || quantity <= 0) {
    throw new AppError(400, 'INVALID_RESERVATION_QUANTITY', 'Reservation quantity must be greater than zero');
  }

  const updatedTicketType = await tx.ticketType.update({
    where: { id: ticketTypeId },
    data: {
      soldQuantity: {
        increment: quantity,
      },
    },
  });

  return updatedTicketType;
}

/**
 * Releases reserved inventory for a ticket tier safely within an active database transaction.
 * Uses a guarded updateMany query to ensure sold_quantity never drops below zero.
 *
 * @param {object} tx Prisma transaction client
 * @param {string} ticketTypeId UUID of the ticket type
 * @param {number} quantity Number of tickets to release back into availability
 * @returns {Promise<boolean>} Resolves to true when stock is successfully released
 */
export async function release(tx, ticketTypeId, quantity) {
  if (!quantity || quantity <= 0) {
    return true;
  }

  const result = await tx.ticketType.updateMany({
    where: {
      id: ticketTypeId,
      soldQuantity: {
        gte: quantity,
      },
    },
    data: {
      soldQuantity: {
        decrement: quantity,
      },
    },
  });

  if (result.count === 0) {
    logger.error(
      { ticketTypeId, quantity },
      'Inventory release failed: current soldQuantity is lower than release quantity'
    );
    throw new AppError(
      500,
      'INVENTORY_RELEASE_INCONSISTENCY',
      'Failed to safely release reserved inventory'
    );
  }

  return true;
}

export default {
  reserve,
  release,
};
