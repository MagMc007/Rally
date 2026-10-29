import { describe, it, expect } from 'vitest';
import {
  createTicketTypeSchema,
  updateTicketTypeSchema,
  eventIdParamSchema,
  ticketTypeIdParamSchema,
} from '../src/modules/tickets/validation.js';

describe('Ticket Types Validation Schemas', () => {
  describe('createTicketTypeSchema', () => {
    const validPayload = {
      name: 'Early Bird Admission',
      description: 'Discounted access for early registrants',
      price: 150.5,
      quantity: 100,
      purchaseLimit: 4,
    };

    it('should validate a correct paid ticket tier payload', () => {
      const result = createTicketTypeSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
      expect(result.data.name).toBe('Early Bird Admission');
      expect(result.data.price).toBe(150.5);
      expect(result.data.quantity).toBe(100);
      expect(result.data.purchaseLimit).toBe(4);
    });

    it('should validate a free ticket tier with price of 0', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        name: 'Free Community Pass',
        price: 0,
      });
      expect(result.success).toBe(true);
      expect(result.data.price).toBe(0);
    });

    it('should allow nullable or omitted description and purchaseLimit', () => {
      const result = createTicketTypeSchema.safeParse({
        name: 'General Admission',
        price: 50,
        quantity: 200,
      });
      expect(result.success).toBe(true);
      expect(result.data.description).toBeUndefined();
      expect(result.data.purchaseLimit).toBeUndefined();
    });

    it('should reject empty or whitespace-only name', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        name: '   ',
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('must not be empty');
    });

    it('should reject names longer than 100 characters', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        name: 'a'.repeat(101),
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('must not exceed 100 characters');
    });

    it('should reject negative price', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        price: -10,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('greater than or equal to 0');
    });

    it('should reject quantity less than 1', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        quantity: 0,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Quantity must be at least 1');
    });

    it('should reject non-integer quantity', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        quantity: 12.5,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('must be an integer');
    });

    it('should reject non-positive purchaseLimit', () => {
      const result = createTicketTypeSchema.safeParse({
        ...validPayload,
        purchaseLimit: 0,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Purchase limit must be at least 1');
    });
  });

  describe('updateTicketTypeSchema', () => {
    it('should allow partial updates with valid fields', () => {
      const result = updateTicketTypeSchema.safeParse({
        price: 200,
        quantity: 150,
      });
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ price: 200, quantity: 150 });
    });

    it('should reject update if no fields are provided', () => {
      const result = updateTicketTypeSchema.safeParse({});
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('At least one field must be provided');
    });

    it('should reject negative price on update', () => {
      const result = updateTicketTypeSchema.safeParse({
        price: -5,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('greater than or equal to 0');
    });
  });

  describe('parameter schemas', () => {
    it('should validate valid eventId UUID', () => {
      const valid = eventIdParamSchema.safeParse({
        eventId: '11111111-1111-1111-1111-111111111111',
      });
      expect(valid.success).toBe(true);
    });

    it('should reject invalid eventId format', () => {
      const invalid = eventIdParamSchema.safeParse({
        eventId: 'not-a-uuid',
      });
      expect(invalid.success).toBe(false);
      expect(invalid.error.issues[0].message).toContain('Must be a valid UUID');
    });

    it('should validate valid ticketTypeId UUID', () => {
      const valid = ticketTypeIdParamSchema.safeParse({
        id: '22222222-2222-2222-2222-222222222222',
      });
      expect(valid.success).toBe(true);
    });

    it('should reject invalid ticketTypeId format', () => {
      const invalid = ticketTypeIdParamSchema.safeParse({
        id: 'invalid-id',
      });
      expect(invalid.success).toBe(false);
    });
  });
});
