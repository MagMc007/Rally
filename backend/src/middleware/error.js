import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Global Express error handling middleware.
 * Formats all errors into the standard Rally API error envelope.
 *
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function errorHandler(err, req, res, next) {
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected internal server error occurred';
  let details = [];

  // 1. Domain AppError instances
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details || [];
  }
  // 2. Zod validation errors
  else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }));
  }
  // 3. Express body-parser JSON syntax and payload size errors
  else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Malformed JSON in request body';
    details = [{ message: err.message }];
  } else if (err?.type === 'entity.too.large' || err?.status === 413) {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds maximum allowed size';
  }
  // 4. Prisma known request errors
  else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        statusCode = 409;
        code = 'CONFLICT';
        const target = Array.isArray(err.meta?.target)
          ? err.meta.target.join(', ')
          : err.meta?.target || 'resource';
        message = `Unique constraint violation on ${target}`;
        details = [{ field: target, message: 'Value already exists' }];
        break;
      }
      case 'P2025': {
        statusCode = 404;
        code = 'NOT_FOUND';
        message = (err.meta?.cause && typeof err.meta.cause === 'string')
          ? err.meta.cause
          : 'Record not found';
        break;
      }
      case 'P2003': {
        statusCode = 409;
        code = 'CONFLICT';
        const field = err.meta?.field_name || 'relation';
        message = `Foreign key constraint failed on ${field}`;
        details = [{ field, message: 'Referenced entity not found or violates relation' }];
        break;
      }
      case 'P2010': {
        // Raw query or custom check constraint violation
        const dbCode = err.meta?.code;
        if (dbCode === '23514') {
          statusCode = 400;
          code = 'VALIDATION_ERROR';
          message = 'Database check constraint violation';
          details = [{ message: err.meta?.message || 'Check constraint failed' }];
        } else {
          statusCode = 500;
          code = 'DATABASE_ERROR';
          message = isProduction ? 'A database error occurred' : err.message;
        }
        break;
      }
      case 'P2034': {
        statusCode = 409;
        code = 'CONFLICT';
        message = 'A concurrency write conflict occurred. Please retry your request.';
        break;
      }
      default: {
        statusCode = 500;
        code = 'DATABASE_ERROR';
        message = isProduction ? 'A database error occurred' : err.message;
        break;
      }
    }
  }
  // 5. Prisma validation errors (programmer error in queries)
  else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 500;
    code = 'INTERNAL_SERVER_ERROR';
    message = isProduction ? 'An internal database error occurred' : err.message;
  }
  // 6. Direct postgres check constraint error (code 23514 from driver adapter)
  else if (err?.code === '23514') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Database check constraint violation';
    details = [{ message: err.message }];
  }
  // 7. Generic unexpected errors
  else {
    statusCode = err.status || err.statusCode || 500;
    if (statusCode >= 400 && statusCode < 500) {
      code = err.code || 'BAD_REQUEST';
      message = err.message || 'Bad request';
    } else {
      statusCode = 500;
      code = 'INTERNAL_SERVER_ERROR';
      message = isProduction ? 'An unexpected internal server error occurred' : err.message;
    }
  }

  // Log 5xx errors as errors, 4xx errors as warnings with correlation req.id
  const logPayload = {
    reqId: req.id,
    method: req.method,
    url: req.originalUrl,
    statusCode,
    errorCode: code,
    message: err.message,
    stack: isProduction && statusCode < 500 ? undefined : err.stack,
  };

  if (statusCode >= 500) {
    logger.error(logPayload, 'Server Error');
  } else {
    logger.warn(logPayload, 'Client Request Error');
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details,
    },
  });
}

export default errorHandler;
