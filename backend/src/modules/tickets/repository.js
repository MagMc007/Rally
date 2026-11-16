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

/**
 * Batch persists ticket records within a transaction or database client.
 *
 * @param {Array<object>} ticketsData Array of ticket entities to create
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<Prisma.BatchPayload>}
 */
export async function createManyTickets(ticketsData, db = prisma) {
  return db.ticket.createMany({
    data: ticketsData,
  });
}

/**
 * Retrieves all tickets associated with a specific order.
 *
 * @param {string} orderId Order UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<Array<object>>}
 */
export async function findTicketsByOrderId(orderId, db = prisma) {
  return db.ticket.findMany({
    where: { orderId },
    include: {
      event: true,
      order: {
        include: {
          ticketType: true,
          user: {
            select: { id: true, name: true, username: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
}

/**
 * Retrieves a single ticket by its primary key UUID with complete relations.
 *
 * @param {string} id Ticket UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findTicketById(id, db = prisma) {
  return db.ticket.findUnique({
    where: { id },
    include: {
      event: {
        include: {
          organizer: {
            select: { id: true, name: true, username: true },
          },
        },
      },
      order: {
        include: {
          ticketType: true,
          user: {
            select: { id: true, name: true, username: true },
          },
        },
      },
    },
  });
}

/**
 * Retrieves a ticket record by its cryptographic QR token.
 *
 * @param {string} qrToken Signed QR token string
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findTicketByQrToken(qrToken, db = prisma) {
  return db.ticket.findUnique({
    where: { qrToken },
    include: {
      event: true,
      order: {
        include: {
          ticketType: true,
          user: {
            select: { id: true, name: true, username: true },
          },
        },
      },
    },
  });
}

/**
 * Retrieves a ticket record by its human-readable code.
 *
 * @param {string} ticketCode Unique ticket code (e.g. "RLY-8F3K29QX")
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findTicketByCode(ticketCode, db = prisma) {
  return db.ticket.findUnique({
    where: { ticketCode },
    include: {
      event: true,
      order: {
        include: {
          ticketType: true,
          user: {
            select: { id: true, name: true, username: true },
          },
        },
      },
    },
  });
}

/**
 * Retrieves a paginated list of tickets owned by a specific attendee with optional filtering.
 *
 * @param {object} params
 * @param {string} params.userId Attendee user UUID
 * @param {string} [params.status] Filter by ticket status (VALID, USED, CANCELLED)
 * @param {string} [params.eventId] Filter by event UUID
 * @param {number} [params.limit=20]
 * @param {number} [params.offset=0]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ total: number, tickets: Array<object> }>}
 */
export async function listUserTickets(
  { userId, status, eventId, limit = 20, offset = 0 },
  db = prisma
) {
  const where = {
    order: {
      userId,
    },
  };

  if (status) {
    where.status = status;
  }

  if (eventId) {
    where.eventId = eventId;
  }

  const [total, tickets] = await Promise.all([
    db.ticket.count({ where }),
    db.ticket.findMany({
      where,
      include: {
        event: {
          select: {
            id: true,
            title: true,
            venue: true,
            city: true,
            policies: true,
            startAt: true,
            endAt: true,
            bannerUrl: true,
            status: true,
          },
        },
        order: {
          select: {
            id: true,
            ticketType: {
              select: {
                id: true,
                name: true,
                price: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
  ]);

  return { total, tickets };
}

/**
 * Atomically marks an unredeemed ticket as USED at the door.
 * Eliminates double-scan race conditions via conditional updateMany.
 *
 * @param {string} ticketId Ticket UUID
 * @param {string} eventId Event UUID
 * @param {Date} dbNow Database server timestamp
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @returns {Promise<number>} Number of rows updated (1 if successful, 0 if raced or already used)
 */
export async function atomicCheckIn(ticketId, eventId, dbNow, tx) {
  const result = await tx.ticket.updateMany({
    where: {
      id: ticketId,
      eventId,
      status: 'VALID',
    },
    data: {
      status: 'USED',
      checkedInAt: dbNow,
    },
  });

  return result.count;
}

/**
 * Invalidates all tickets associated with an event upon cancellation.
 *
 * @param {string} eventId Event UUID
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @returns {Promise<Prisma.BatchPayload>}
 */
export async function cancelTicketsByEventId(eventId, tx) {
  return tx.ticket.updateMany({
    where: {
      eventId,
      status: {
        not: 'CANCELLED',
      },
    },
    data: {
      status: 'CANCELLED',
    },
  });
}

/**
 * Fetches the current database timestamp using SELECT now().
 *
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [tx=prisma]
 * @returns {Promise<Date>} Current database server time
 */
export async function getDatabaseTime(tx = prisma) {
  const result = await tx.$queryRaw`SELECT now() as now`;
  return result[0]?.now ? new Date(result[0].now) : new Date();
}

export default {
  create,
  findById,
  findByIdWithLock,
  findManyByEventId,
  update,
  deleteById,
  countByEventId,
  createManyTickets,
  findTicketsByOrderId,
  findTicketById,
  findTicketByQrToken,
  findTicketByCode,
  listUserTickets,
  atomicCheckIn,
  cancelTicketsByEventId,
  getDatabaseTime,
};
