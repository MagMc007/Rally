import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { app } from '../src/app.js';
import { prisma } from '../src/database/client.js';
import { z } from 'zod';
import { validate } from '../src/middleware/validate.js';
import { errorHandler } from '../src/middleware/error.js';
import { getPagination, buildPaginationMeta } from '../src/utils/pagination.js';

describe('Rally Backend M1 Foundation — Test Suite', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Health & Info Endpoints', () => {
    it('GET /health - returns 200 OK and confirms database connection', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.headers).toHaveProperty('x-request-id');
      expect(res.body).toMatchObject({
        success: true,
        data: {
          status: 'ok',
          database: 'connected',
        },
      });
      expect(res.body.data).toHaveProperty('timestamp');
    });

    it('GET / - returns 200 with system metadata', async () => {
      const res = await request(app).get('/');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: {
          name: 'Rally API',
          version: '0.1.0',
          milestone: 'M1 - Foundation',
        },
      });
    });
  });

  describe('Error Handling Middleware', () => {
    it('GET /api/unknown-route - returns 404 with standard error envelope', async () => {
      const res = await request(app).get('/api/unknown-route');

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        error: {
          code: 'NOT_FOUND',
        },
      });
      expect(res.body.error.message).toContain('/api/unknown-route');
    });

    it('POST with malformed JSON - returns 400 with VALIDATION_ERROR envelope', async () => {
      const res = await request(app)
        .post('/health')
        .set('Content-Type', 'application/json')
        .send('{ "invalidJson": ');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Malformed JSON in request body',
        },
      });
    });
  });

  describe('Validation Middleware', () => {
    let testApp;

    beforeAll(() => {
      testApp = express();
      testApp.use(express.json());

      const testSchema = {
        body: z.object({
          title: z.string().min(3),
          quantity: z.number().int().positive(),
        }),
      };

      testApp.post('/api/test-validation', validate(testSchema), (req, res) => {
        res.status(200).json({ success: true, data: req.body });
      });

      testApp.use(errorHandler);
    });

    it('validates valid payload and returns 200', async () => {
      const res = await request(testApp)
        .post('/api/test-validation')
        .send({ title: 'Tech Conference', quantity: 100 });

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ title: 'Tech Conference', quantity: 100 });
    });

    it('rejects invalid payload with 400 and structured validation details', async () => {
      const res = await request(testApp)
        .post('/api/test-validation')
        .send({ title: 'No', quantity: -5 });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
        },
      });
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Pagination Utility', () => {
    it('calculates default take and skip', () => {
      const result = getPagination({});
      expect(result).toEqual({
        page: 1,
        limit: 20,
        offset: 0,
        take: 20,
        skip: 0,
      });
    });

    it('respects query page and limit with boundaries', () => {
      const result = getPagination({ page: '3', limit: '15' }, { maxLimit: 50 });
      expect(result).toEqual({
        page: 3,
        limit: 15,
        offset: 30,
        take: 15,
        skip: 30,
      });
    });

    it('caps limit at maxLimit', () => {
      const result = getPagination({ page: '1', limit: '500' }, { maxLimit: 100 });
      expect(result.limit).toBe(100);
      expect(result.take).toBe(100);
    });

    it('builds standard pagination meta object', () => {
      const meta = buildPaginationMeta(45, 2, 20);
      expect(meta).toEqual({
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
        hasNext: true,
        hasPrev: true,
      });
    });
  });
});
