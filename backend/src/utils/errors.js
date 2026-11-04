export class AppError extends Error {
  /**
   * @param {number} statusCode HTTP status code
   * @param {string} code Error code string (e.g. VALIDATION_ERROR, NOT_FOUND)
   * @param {string} message Human-readable error message
   * @param {Array<any>} [details=[]] Specific error details (field errors, issues)
   */
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details = []) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', codeOrDetails = 'UNAUTHORIZED', details = []) {
    if (typeof codeOrDetails === 'string') {
      super(401, codeOrDetails, message, details);
    } else {
      super(401, 'UNAUTHORIZED', message, Array.isArray(codeOrDetails) ? codeOrDetails : details);
    }
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden', details = []) {
    super(403, 'FORBIDDEN', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details = []) {
    super(404, 'NOT_FOUND', message, details);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict', codeOrDetails = 'CONFLICT', details = []) {
    if (typeof codeOrDetails === 'string') {
      super(409, codeOrDetails, message, details);
    } else {
      super(409, 'CONFLICT', message, Array.isArray(codeOrDetails) ? codeOrDetails : details);
    }
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests, please try again later', details = []) {
    super(429, 'RATE_LIMIT_EXCEEDED', message, details);
  }
}
