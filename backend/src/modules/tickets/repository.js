import { Prisma } from '@prisma/client';
import { prisma } from '../../database/client.js';

/**
 * Persists a new ticket tier record in the database.
 *
 * @param {object} data
 * @param {string} data.eventId
 * @param {string} data.name
 * @param {string} [data.description]
 * @param {number|string|Prisma.Decimal} data.price
 * @param {number} data.quantity
 * @param {number} [data.purchaseLimit]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function create(data, db = prisma) {
  return db.ticketType.create({
    data: {
      eventId: data.eventId,
      name: data.name,
      description: data.description || null,
      price:
        data.price instanceof Prisma.Decimal
          ? data.price
          : new Prisma.Decimal(data.price),
      quantity: data.quantity,
      purchaseLimit: data.purchaseLimit ?? null,
    },
  });
}

/**
 * Retrieves a single ticket tier by its primary key UUID.
 *
 * @param {string} id Ticket type UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findById(id, db = prisma) {
  return db.ticketType.findUnique({
    where: { id },
    include: {
      event: {
        select: {
          id: true,
          organizerId: true,
          status: true,
          moderationStatus: true,
        },
      },
    },
  });
}

/**
 * Retrieves a ticket tier with an exclusive row-level lock (FOR UPDATE) within a transaction.
 *
 * @param {string} id Ticket type UUID
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @returns {Promise<object|null>}
 */
export async function findByIdWithLock(id, tx) {
  const rows = await tx.$queryRaw`
    SELECT
      id,
      event_id as "eventId",
      name,
      description,
      price,
      quantity,
      sold_quantity as "soldQuantity",
      purchase_limit as "purchaseLimit",
      created_at as "createdAt",
      updated_at as "updatedAt"
    FROM ticket_types
    WHERE id = ${id}::uuid
    FOR UPDATE
  `;

  return rows[0] || null;
}

/**
 * Lists all ticket tiers configured for a specific event.
 *
 * @param {string} eventId Event UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<Array<object>>}
 */
export async function findManyByEventId(eventId, db = prisma) {
  return db.ticketType.findMany({
    where: { eventId },
    orderBy: { createdAt: 'asc' },
  });
}

/**
 * Updates a ticket tier's attributes.
 *
 * @param {string} id Ticket type UUID
 * @param {object} data Fields to update
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function update(id, data, db = prisma) {
  const updateData = {};

  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.price !== undefined) {
    updateData.price =
      data.price instanceof Prisma.Decimal
        ? data.price
        : new Prisma.Decimal(data.price);
  }
  if (data.quantity !== undefined) updateData.quantity = data.quantity;
  if (data.purchaseLimit !== undefined) updateData.purchaseLimit = data.purchaseLimit;
  if (data.soldQuantity !== undefined) updateData.soldQuantity = data.soldQuantity;

  return db.ticketType.update({
    where: { id },
    data: updateData,
  });
}

/**
 * Removes a ticket tier record by ID.
 *
 * @param {string} id Ticket type UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function deleteById(id, db = prisma) {
  return db.ticketType.delete({
    where: { id },
  });
}

/**
 * Counts the number of ticket tiers configured for an event.
 *
 * @param {string} eventId Event UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<number>}
 */
export async function countByEventId(eventId, db = prisma) {
  return db.ticketType.count({
    where: { eventId },
  });
}
