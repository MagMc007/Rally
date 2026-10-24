/**
 * Parses page and limit from query parameters and calculates offset/skip and limit/take.
 *
 * @param {object} [query={}] Express req.query object
 * @param {object} [options={}] Default pagination options
 * @param {number} [options.defaultPage=1] Default page index (1-based)
 * @param {number} [options.defaultLimit=20] Default items per page
 * @param {number} [options.maxLimit=100] Maximum allowed items per page
 * @returns {{ page: number, limit: number, offset: number, take: number, skip: number }}
 */
export function getPagination(query = {}, options = {}) {
  const defaultPage = options.defaultPage ?? 1;
  const defaultLimit = options.defaultLimit ?? 20;
  const maxLimit = options.maxLimit ?? 100;

  let page = parseInt(query.page, 10);
  if (Number.isNaN(page) || page < 1) {
    page = defaultPage;
  }

  let limit = parseInt(query.limit, 10);
  if (Number.isNaN(limit) || limit < 1) {
    limit = defaultLimit;
  } else if (limit > maxLimit) {
    limit = maxLimit;
  }

  const offset = (page - 1) * limit;

  return {
    page,
    limit,
    offset,
    take: limit,
    skip: offset,
  };
}

/**
 * Builds the standard pagination metadata object for the response envelope.
 *
 * @param {number} total Total number of matching records in the database
 * @param {number} page Current 1-based page
 * @param {number} limit Items per page
 * @returns {{ page: number, limit: number, total: number, totalPages: number, hasNext: boolean, hasPrev: boolean }}
 */
export function buildPaginationMeta(total, page, limit) {
  const totalPages = Math.ceil(total / limit) || 1;

  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}
