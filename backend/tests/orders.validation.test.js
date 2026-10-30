import { describe, it, expect } from 'vitest';
import {
  createOrderSchema,
  getOrderSchema,
  cancelOrderSchema,
  listOrdersSchema,
} from '../src/modules/orders/validation.js';

describe('Orders Validation Schemas', () => {
  describe('createOrderSchema', () => {
    const validBody = {
      ticketTypeId: '77777777-7777-7777-7777-777777777777',
      quantity: 2,
    };

    it('should validate a correct order creation payload', () => {
      const result = createOrderSchema.body.safeParse(validBody);
      expect(result.success).toBe(true);
      expect(result.data.ticketTypeId).toBe('77777777-7777-7777-7777-777777777777');
      expect(result.data.quantity).toBe(2);
    });

    it('should coerce string numbers into integer quantities', () => {
      const result = createOrderSchema.body.safeParse({
        ...validBody,
        quantity: '4',
      });
      expect(result.success).toBe(true);
      expect(result.data.quantity).toBe(4);
    });

    it('should reject non-UUID ticketTypeId', () => {
      const result = createOrderSchema.body.safeParse({
        ...validBody,
        ticketTypeId: 'not-a-valid-uuid',
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Invalid ticket tier ID format');
    });

    it('should reject quantity less than 1', () => {
      const result = createOrderSchema.body.safeParse({
        ...validBody,
        quantity: 0,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Quantity must be at least 1');
    });

    it('should reject quantity exceeding maximum order cap of 10', () => {
      const result = createOrderSchema.body.safeParse({
        ...validBody,
        quantity: 11,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Maximum order quantity cap is 10');
    });

    it('should reject floating-point quantities', () => {
      const result = createOrderSchema.body.safeParse({
        ...validBody,
        quantity: 2.5,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Quantity must be an integer');
    });
  });

  describe('getOrderSchema', () => {
    it('should validate a valid UUID in params', () => {
      const result = getOrderSchema.params.safeParse({
        id: '550e8400-e29b-41d4-a716-446655440000',
      });
      expect(result.success).toBe(true);
      expect(result.data.id).toBe('550e8400-e29b-41d4-a716-446655440000');
    });

    it('should reject malformed UUID in params', () => {
      const result = getOrderSchema.params.safeParse({
        id: 'invalid-id-123',
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Invalid order ID format');
    });
  });

  describe('cancelOrderSchema', () => {
    it('should validate a valid UUID in params', () => {
      const result = cancelOrderSchema.params.safeParse({
        id: '550e8400-e29b-41d4-a716-446655440000',
      });
      expect(result.success).toBe(true);
    });

    it('should reject non-UUID params', () => {
      const result = cancelOrderSchema.params.safeParse({
        id: 'not-uuid',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('listOrdersSchema', () => {
    it('should accept valid status filter and pagination parameters', () => {
      const result = listOrdersSchema.query.safeParse({
        status: 'PENDING',
        page: '2',
        limit: '15',
      });
      expect(result.success).toBe(true);
      expect(result.data.status).toBe('PENDING');
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(15);
    });

    it('should apply defaults when page and limit are omitted', () => {
      const result = listOrdersSchema.query.safeParse({});
      expect(result.success).toBe(true);
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(20);
    });

    it('should reject invalid status value', () => {
      const result = listOrdersSchema.query.safeParse({
        status: 'UNKNOWN_STATUS',
      });
      expect(result.success).toBe(false);
    });
  });
});
