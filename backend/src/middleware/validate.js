import { ZodError } from 'zod';
import { ValidationError } from '../utils/errors.js';

/**
 * Middleware factory for validating Express request parts using Zod schemas.
 *
 * @param {object} schemas
 * @param {import('zod').ZodTypeAny} [schemas.body] Schema for req.body
 * @param {import('zod').ZodTypeAny} [schemas.query] Schema for req.query
 * @param {import('zod').ZodTypeAny} [schemas.params] Schema for req.params
 * @returns {import('express').RequestHandler}
 */
export function validate(schemas = {}) {
  return async (req, res, next) => {
    try {
      if (schemas.params) {
        req.params = await schemas.params.parseAsync(req.params);
      }
      if (schemas.query) {
        req.query = await schemas.query.parseAsync(req.query);
      }
      if (schemas.body) {
        req.body = await schemas.body.parseAsync(req.body);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        }));
        return next(new ValidationError('Validation failed', details));
      }
      next(err);
    }
  };
}

export default validate;
