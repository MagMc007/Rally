import { prisma } from '../../database/client.js';

/**
 * Standard relational projection for order records including ticket tier and basic event details.
 */
const ORDER_INCLUDE = {
  ticketType: {
    select: {
      id: true,
      name: true,
      price: true,
      quantity: true,
      soldQuantity: true,
      purchaseLimit: true,
      eventId: true,
      event: {
        select: {
          id: true,
          title: true,
          venue: true,
          city: true,
          policies: true,
          startAt: true,
          endAt: true,
          status: true,
          moderationStatus: true,
          organizerId: true,
        },
      },
    },
  },
  refunds: {
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
  payments: {
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
  tickets: {
    select: {
      id: true,
      ticketCode: true,
      status: true,
      checkedInAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  },
};

/**
 * Locks a ticket tier row using SELECT ... FOR UPDATE within an active transaction.
 *
 * @param {string} ticketTypeId UUID of the ticket type
 * @param {object} tx Prisma transaction client
 * @returns {Promise<object|null>} Locked ticket type record with camelCase properties
 */
export async function lockTicketType(ticketTypeId, tx) {
  const rows = await tx.$queryRaw`
    SELECT 
      id, 
      event_id AS "eventId", 
      name, 
      description, 
      price, 
      quantity, 
      sold_quantity AS "soldQuantity", 
      purchase_limit AS "purchaseLimit"
    FROM ticket_types
    WHERE id = ${ticketTypeId}::uuid
    FOR UPDATE
  `;

  return rows[0] || null;
}

/**
 * Calculates a reliable expiration timestamp based on database server time.
 * Eliminates application server clock skew.
 *
 * @param {number} holdMinutes Duration of hold window in minutes
 * @param {object} tx Prisma transaction client
 * @returns {Promise<Date>} Calculated expiration date
 */
export async function calculateHoldExpiration(holdMinutes, tx) {
  const rows = await tx.$queryRaw`
    SELECT (now() + make_interval(mins => ${holdMinutes}::int)) AS expires_at
  `;

  return rows[0]?.expires_at ? new Date(rows[0].expires_at) : null;
}

/**
 * Retrieves a single order by ID with related ticket tier and event details.
 *
 * @param {string} id UUID of the order
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Order record
 */
export async function findById(id, db = prisma) {
  return db.order.findUnique({
    where: { id },
    include: ORDER_INCLUDE,
  });
}

/**
 * Lists orders belonging to a specific user with filtering and pagination.
 *
 * @param {string} userId UUID of the user
 * @param {object} options
 * @param {string} [options.status] Optional OrderStatus filter
 * @param {number} [options.limit=20] Number of items to fetch
 * @param {number} [options.offset=0] Number of items to skip
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<{ orders: object[], total: number }>}
 */
export async function listByUserId(userId, { status, limit = 20, offset = 0 } = {}, db = prisma) {
  const where = {
    userId,
    ...(status ? { status } : {}),
  };

  const [orders, total] = await Promise.all([
    db.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    db.order.count({ where }),
  ]);

  return { orders, total };
}

/**
 * Finds an unexpired PENDING order for a given user and ticket type.
 *
 * @param {string} userId UUID of the user
 * @param {string} ticketTypeId UUID of the ticket type
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object|null>} Active pending order if found
 */
export async function findUnexpiredPendingOrder(userId, ticketTypeId, db = prisma) {
  return db.order.findFirst({
    where: {
      userId,
      ticketTypeId,
      status: 'PENDING',
      expiresAt: {
        gt: new Date(),
      },
    },
    include: ORDER_INCLUDE,
  });
}

/**
 * Computes the cumulative quantity of tickets already purchased (PAID) or
 * currently held in active checkout (unexpired PENDING) by a user for a ticket tier.
 *
 * @param {string} userId UUID of the user
 * @param {string} ticketTypeId UUID of the ticket tier
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<number>} Total quantity count
 */
export async function getUserPurchasedAndHeldQuantity(userId, ticketTypeId, db = prisma) {
  const result = await db.order.aggregate({
    _sum: {
      quantity: true,
    },
    where: {
      userId,
      ticketTypeId,
      OR: [
        { status: 'PAID' },
        {
          status: 'PENDING',
          expiresAt: {
            gt: new Date(),
          },
        },
      ],
    },
  });

  return result._sum.quantity || 0;
}

/**
 * Batch variant of getUserPurchasedAndHeldQuantity. Computes the cumulative
 * quantity of tickets a user has purchased (PAID) or is holding (unexpired
 * PENDING) for several ticket tiers in a single groupBy query.
 *
 * @param {string} userId UUID of the user
 * @param {string[]} ticketTypeIds UUIDs of the ticket tiers
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<Map<string, number>>} Map of ticketTypeId to quantity count
 */
export async function getUserPurchasedAndHeldQuantitiesByEvent(userId, ticketTypeIds, db = prisma) {
  if (ticketTypeIds.length === 0) {
    return new Map();
  }

  const groups = await db.order.groupBy({
    by: ['ticketTypeId'],
    _sum: {
      quantity: true,
    },
    where: {
      userId,
      ticketTypeId: {
        in: ticketTypeIds,
      },
      OR: [
        { status: 'PAID' },
        {
          status: 'PENDING',
          expiresAt: {
            gt: new Date(),
          },
        },
      ],
    },
  });

  return new Map(groups.map((group) => [group.ticketTypeId, group._sum.quantity || 0]));
}

/**
 * Inserts a new order record into the database.
 *
 * @param {object} data
 * @param {string} data.userId
 * @param {string} data.ticketTypeId
 * @param {number} data.quantity
 * @param {import('@prisma/client').Prisma.Decimal|string|number} data.totalAmount
 * @param {string} [data.status='PENDING']
 * @param {Date|null} [data.expiresAt=null]
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object>} Created order record
 */
export async function create(data, db = prisma) {
  return db.order.create({
    data: {
      userId: data.userId,
      ticketTypeId: data.ticketTypeId,
      quantity: data.quantity,
      totalAmount: data.totalAmount,
      status: data.status || 'PENDING',
      expiresAt: data.expiresAt || null,
    },
    include: ORDER_INCLUDE,
  });
}

/**
 * Updates an order's status.
 *
 * @param {string} id UUID of the order
 * @param {string} status New OrderStatus
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<object>} Updated order record
 */
export async function updateStatus(id, status, db = prisma) {
  return db.order.update({
    where: { id },
    data: { status },
    include: ORDER_INCLUDE,
  });
}

/**
 * Atomically marks a PENDING order as CANCELLED using guarded updateMany.
 *
 * @param {string} id UUID of the order
 * @param {object} [db=prisma] Database client or transaction instance
 * @returns {Promise<number>} Number of updated rows (1 if successful, 0 if not PENDING)
 */
export async function cancelPendingOrder(id, db = prisma) {
  const result = await db.order.updateMany({
    where: {
      id,
      status: 'PENDING',
    },
    data: {
      status: 'CANCELLED',
    },
  });

  return result.count;
}

/**
 * Fetches and locks a batch of expired PENDING orders for cleanup.
 *
 * @param {number} [limit=50] Batch size
 * @param {object} tx Prisma transaction client
 * @returns {Promise<Array<{ id: string, ticketTypeId: string, quantity: number }>>}
 */
export async function findExpiredPendingOrders(limit = 50, tx) {
  return tx.$queryRaw`
    SELECT 
      id, 
      ticket_type_id AS "ticketTypeId", 
      quantity
    FROM orders
    WHERE status = 'PENDING' AND expires_at <= now()
    ORDER BY expires_at ASC
    LIMIT ${limit}
    FOR UPDATE SKIP LOCKED
  `;
}

/**
 * Locks an order row using SELECT ... FOR UPDATE within an active transaction.
 *
 * @param {string} orderId UUID of the order
 * @param {object} tx Prisma transaction client
 * @returns {Promise<object|null>} Locked order record with camelCase properties
 */
export async function lockOrder(orderId, tx) {
  const rows = await tx.$queryRaw`
    SELECT 
      id, 
      user_id AS "userId", 
      ticket_type_id AS "ticketTypeId", 
      quantity, 
      total_amount AS "totalAmount", 
      status, 
      expires_at AS "expiresAt"
    FROM orders
    WHERE id = ${orderId}::uuid
    FOR UPDATE
  `;

  return rows[0] || null;
}

export default {
  lockTicketType,
  lockOrder,
  calculateHoldExpiration,
  findById,
  listByUserId,
  findUnexpiredPendingOrder,
  getUserPurchasedAndHeldQuantity,
  getUserPurchasedAndHeldQuantitiesByEvent,
  create,
  updateStatus,
  cancelPendingOrder,
  findExpiredPendingOrders,
};
