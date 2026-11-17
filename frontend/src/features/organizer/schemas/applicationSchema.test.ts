import { describe, it, expect } from 'vitest';
import { applicationSchema } from './applicationSchema';

describe('applicationSchema', () => {
  it('validates a complete and correct organizer application with all required fields', () => {
    const result = applicationSchema.safeParse({
      businessName: 'Addis Live Events',
      phone: '+251911223344',
      description: 'Full-service event management and live concert organizers.',
      documentUrl: 'https://example.com/docs/business-license.pdf',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.businessName).toBe('Addis Live Events');
      expect(result.data.phone).toBe('+251911223344');
      expect(result.data.description).toBe(
        'Full-service event management and live concert organizers.'
      );
      expect(result.data.documentUrl).toBe('https://example.com/docs/business-license.pdf');
    }
  });

  it('rejects an application when required fields are missing or empty', () => {
    const emptyResult = applicationSchema.safeParse({
      businessName: '',
      phone: '',
      description: '',
      documentUrl: '',
    });

    expect(emptyResult.success).toBe(false);
    if (!emptyResult.success) {
      const fieldErrors = emptyResult.error.flatten().fieldErrors;
      expect(fieldErrors.businessName).toBeDefined();
      expect(fieldErrors.phone).toBeDefined();
      expect(fieldErrors.description).toBeDefined();
      expect(fieldErrors.documentUrl).toBeDefined();
    }
  });

  it('rejects a business name shorter than 2 characters', () => {
    const result = applicationSchema.safeParse({
      businessName: 'A',
      phone: '+251911223344',
      description: 'Full-service event management and live concert organizers.',
      documentUrl: 'https://example.com/docs/business-license.pdf',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        'Business or organization name must be at least 2 characters'
      );
    }
  });

  it('rejects phone numbers longer than 50 characters', () => {
    const result = applicationSchema.safeParse({
      businessName: 'Addis Live Events',
      phone: '0'.repeat(51),
      description: 'Full-service event management and live concert organizers.',
      documentUrl: 'https://example.com/docs/business-license.pdf',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Phone number cannot exceed 50 characters');
    }
  });

  it('rejects description longer than 2000 characters', () => {
    const result = applicationSchema.safeParse({
      businessName: 'Addis Live Events',
      phone: '+251911223344',
      description: 'A'.repeat(2001),
      documentUrl: 'https://example.com/docs/business-license.pdf',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Description cannot exceed 2000 characters');
    }
  });

  it('rejects documentUrl if it is not an HTTPS URL', () => {
    const insecure = applicationSchema.safeParse({
      businessName: 'Addis Live Events',
      phone: '+251911223344',
      description: 'Full-service event management and live concert organizers.',
      documentUrl: 'http://insecure.example.com/license.pdf',
    });

    expect(insecure.success).toBe(false);
    if (!insecure.success) {
      expect(insecure.error.issues[0].message).toBe(
        'Document URL must be a valid secure URL starting with https://'
      );
    }

    const invalid = applicationSchema.safeParse({
      businessName: 'Addis Live Events',
      phone: '+251911223344',
      description: 'Full-service event management and live concert organizers.',
      documentUrl: 'ftp://files.example.com/license.pdf',
    });
    expect(invalid.success).toBe(false);
  });
});
