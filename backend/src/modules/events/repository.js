import { Prisma } from '@prisma/client';
import { prisma } from '../../database/client.js';

/**
 * Escapes PostgreSQL LIKE/ILIKE wildcards (% and _) in user search strings.
 *
 * @param {string} str
 * @returns {string}
 */
function escapeLikePattern(str) {
  return str.replace(/([%_\\])/g, '\\$1');
}

/**
 * Retrieves a single event by primary key UUID, including organizer profile details.
 *
 * @param {string} id Event UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object|null>}
 */
export async function findById(id, db = prisma) {
  return db.event.findUnique({
    where: { id },
    include: {
      organizer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
      ticketTypes: {
        select: {
          id: true,
          name: true,
          price: true,
          quantity: true,
          soldQuantity: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      },
    },
  });
}

/**
 * Persists a new event record in the database.
 *
 * @param {object} data
 * @param {string} data.organizerId
 * @param {string} data.title
 * @param {string} [data.description]
 * @param {string} [data.bannerUrl]
 * @param {string} data.category
 * @param {string} data.venue
 * @param {string} data.city
 * @param {string} [data.policies]
 * @param {number} [data.latitude]
 * @param {number} [data.longitude]
 * @param {Date|string} data.startAt
 * @param {Date|string} data.endAt
 * @param {string} [data.status='DRAFT']
 * @param {string} [data.moderationStatus='APPROVED']
 * @param {string} [data.moderationReason]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function create(data, db = prisma) {
  return db.event.create({
    data: {
      organizerId: data.organizerId,
      title: data.title,
      description: data.description || null,
      bannerUrl: data.bannerUrl || null,
      category: data.category,
      venue: data.venue || data.location || 'Main Venue',
      city: data.city || 'Addis Ababa',
      policies: data.policies || null,
      latitude:
        data.latitude !== undefined && data.latitude !== null
          ? new Prisma.Decimal(data.latitude)
          : null,
      longitude:
        data.longitude !== undefined && data.longitude !== null
          ? new Prisma.Decimal(data.longitude)
          : null,
      startAt: new Date(data.startAt),
      endAt: new Date(data.endAt),
      status: data.status || 'DRAFT',
      moderationStatus: data.moderationStatus || 'APPROVED',
      moderationReason: data.moderationReason || null,
    },
    include: {
      organizer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });
}

/**
 * Updates an event's attributes by ID.
 *
 * @param {string} id Event UUID
 * @param {object} data Fields to update
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function update(id, data, db = prisma) {
  const updateData = {};

  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.bannerUrl !== undefined) updateData.bannerUrl = data.bannerUrl;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.venue !== undefined) updateData.venue = data.venue;
  if (data.city !== undefined) updateData.city = data.city;
  if (data.policies !== undefined) updateData.policies = data.policies || null;
  if (data.location !== undefined && data.venue === undefined && data.city === undefined) {
    if (data.location.includes(',')) {
      const parts = data.location.split(',');
      updateData.city = parts.pop().trim();
      updateData.venue = parts.join(',').trim();
    } else {
      updateData.venue = data.location;
    }
  }
  if (data.latitude !== undefined) {
    updateData.latitude =
      data.latitude !== null ? new Prisma.Decimal(data.latitude) : null;
  }
  if (data.longitude !== undefined) {
    updateData.longitude =
      data.longitude !== null ? new Prisma.Decimal(data.longitude) : null;
  }
  if (data.startAt !== undefined) updateData.startAt = new Date(data.startAt);
  if (data.endAt !== undefined) updateData.endAt = new Date(data.endAt);
  if (data.status !== undefined) updateData.status = data.status;
  if (data.moderationStatus !== undefined) updateData.moderationStatus = data.moderationStatus;
  if (data.moderationReason !== undefined) updateData.moderationReason = data.moderationReason;
  if (data.reminderSentAt !== undefined) updateData.reminderSentAt = data.reminderSentAt;

  return db.event.update({
    where: { id },
    data: updateData,
    include: {
      organizer: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });
}

/**
 * Performs an atomic conditional status transition to prevent race conditions.
 *
 * @param {object} params
 * @param {string} params.id Event UUID
 * @param {string} params.expectedStatus Status that must match for the update to occur
 * @param {string} params.targetStatus New status to transition to
 * @param {object} [params.extraData={}] Additional attributes to update atomically
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ count: number }>}
 */
export async function atomicUpdateStatus(
  { id, expectedStatus, targetStatus, extraData = {} },
  db = prisma
) {
  return db.event.updateMany({
    where: {
      id,
      status: expectedStatus,
    },
    data: {
      status: targetStatus,
      ...extraData,
    },
  });
}

/**
 * Deletes an event by its primary key ID.
 *
 * @param {string} id Event UUID
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<object>}
 */
export async function deleteById(id, db = prisma) {
  return db.event.delete({
    where: { id },
  });
}

/**
 * Searches and lists publicly discoverable events with optional full-text search,
 * category, city, venue, and date range filters.
 *
 * @param {object} params
 * @param {string} [params.search] Search query keyword
 * @param {string} [params.category] Event category
 * @param {string} [params.city] City name substring
 * @param {string} [params.venue] Venue name substring
 * @param {string} [params.location] Legacy venue or city substring
 * @param {string} [params.startDate] Minimum start date
 * @param {string} [params.endDate] Maximum start date
 * @param {string} [params.status] Specific status filter
 * @param {number} [params.limit=20]
 * @param {number} [params.offset=0]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ events: Array<object>, total: number }>}
 */
export async function listPublic(
  {
    search,
    category,
    city,
    venue,
    location,
    startDate,
    endDate,
    status,
    limit = 20,
    offset = 0,
  } = {},
  db = prisma
) {
  const where = {
    moderationStatus: { not: 'REMOVED' },
  };

  if (status) {
    where.status = status;
  } else {
    where.status = { in: ['PUBLISHED', 'CLOSED', 'COMPLETED'] };
  }

  if (category) {
    where.category = category;
  }

  if (city) {
    where.city = {
      contains: escapeLikePattern(city.trim()),
      mode: 'insensitive',
    };
  }

  if (venue) {
    where.venue = {
      contains: escapeLikePattern(venue.trim()),
      mode: 'insensitive',
    };
  }

  if (location && !city && !venue) {
    const escaped = escapeLikePattern(location.trim());
    where.OR = [
      { city: { contains: escaped, mode: 'insensitive' } },
      { venue: { contains: escaped, mode: 'insensitive' } },
    ];
  }

  if (startDate || endDate) {
    where.startAt = {};
    if (startDate) {
      where.startAt.gte = new Date(startDate);
    }
    if (endDate) {
      where.startAt.lte = new Date(endDate);
    }
  }

  if (search && search.trim()) {
    const rawSearchTerm = search.trim();
    const searchResults = await db.$queryRaw`
      SELECT id, ts_rank(search_vector, plainto_tsquery('english', ${rawSearchTerm})) as rank
      FROM events
      WHERE search_vector @@ plainto_tsquery('english', ${rawSearchTerm})
        AND moderation_status != 'REMOVED'::moderation_status
      ORDER BY rank DESC
      LIMIT 200
    `;

    const matchedIds = searchResults.map((r) => r.id);
    if (matchedIds.length === 0) {
      return { events: [], total: 0 };
    }

    where.id = { in: matchedIds };
  }

  const [events, total] = await Promise.all([
    db.event.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { startAt: 'asc' },
      include: {
        organizer: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        ticketTypes: {
          select: {
            id: true,
            name: true,
            price: true,
            quantity: true,
            soldQuantity: true,
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    }),
    db.event.count({ where }),
  ]);

  return { events, total };
}

/**
 * Lists events created by a specific organizer.
 *
 * @param {object} params
 * @param {string} params.organizerId Organizer user UUID
 * @param {string} [params.status] Status filter
 * @param {number} [params.limit=20]
 * @param {number} [params.offset=0]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ events: Array<object>, total: number }>}
 */
export async function listOrganizerEvents(
  { organizerId, status, limit = 20, offset = 0 } = {},
  db = prisma
) {
  const where = { organizerId };
  if (status) {
    where.status = status;
  }

  const [events, total] = await Promise.all([
    db.event.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
      include: {
        organizer: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        ticketTypes: {
          select: {
            id: true,
            name: true,
            price: true,
            quantity: true,
            soldQuantity: true,
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    }),
    db.event.count({ where }),
  ]);

  return { events, total };
}

/**
 * Lists events for administrative moderation.
 *
 * @param {object} params
 * @param {string} [params.status] Specific moderation status
 * @param {number} [params.limit=20]
 * @param {number} [params.offset=0]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ events: Array<object>, total: number }>}
 */
export async function listForModeration(
  { status, limit = 20, offset = 0 } = {},
  db = prisma
) {
  const where = {};
  if (status) {
    where.moderationStatus = status;
  } else {
    where.moderationStatus = { in: ['FLAGGED', 'REMOVED'] };
  }

  const [events, total] = await Promise.all([
    db.event.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { updatedAt: 'desc' },
      include: {
        organizer: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        ticketTypes: {
          select: {
            id: true,
            name: true,
            price: true,
            quantity: true,
            soldQuantity: true,
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    }),
    db.event.count({ where }),
  ]);

  return { events, total };
}

/**
 * Batch updates published events that have passed their end time to COMPLETED.
 *
 * @param {Date} [cutoffDate=new Date()]
 * @param {import('@prisma/client').PrismaClient|import('@prisma/client').Prisma.TransactionClient} [db=prisma]
 * @returns {Promise<{ count: number }>}
 */
export async function batchCompletePastEvents(cutoffDate = new Date(), db = prisma) {
  return db.event.updateMany({
    where: {
      status: 'PUBLISHED',
      endAt: { lt: cutoffDate },
    },
    data: {
      status: 'COMPLETED',
    },
  });
}

export default {
  findById,
  create,
  update,
  atomicUpdateStatus,
  deleteById,
  listPublic,
  listOrganizerEvents,
  listForModeration,
  batchCompletePastEvents,
};
