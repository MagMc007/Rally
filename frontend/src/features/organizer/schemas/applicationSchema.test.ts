import { describe, it, expect } from 'vitest';
import { applicationSchema } from './applicationSchema';

describe('applicationSchema', () => {
  it('validates a complete and correct organizer application', () => {
    const result = applicationSchema.safeParse({
      businessName: 'Addis Live Entertainment',
      phone: '+251 91 123 4567',
      description: 'Major music festival promoter in Addis Ababa with 5 years experience.',
      documentUrl: 'https://storage.example.com/licenses/addis-live.pdf',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.businessName).toBe('Addis Live Entertainment');
      expect(result.data.documentUrl).toBe('https://storage.example.com/licenses/addis-live.pdf');
    }
  });

  it('allows optional fields to be omitted or empty strings', () => {
    const result = applicationSchema.safeParse({
      businessName: 'Addis Live',
      phone: '',
      description: '',
      documentUrl: '',
    });

    expect(result.success).toBe(true);
  });

  it('rejects a business name shorter than 2 characters', () => {
    const result = applicationSchema.safeParse({
      businessName: 'A',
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
      businessName: 'Addis Live',
      phone: '0'.repeat(51),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Phone number cannot exceed 50 characters');
    }
  });

  it('rejects documentUrl if it is not an HTTPS URL', () => {
    const insecure = applicationSchema.safeParse({
      businessName: 'Addis Live',
      documentUrl: 'http://insecure.example.com/doc.pdf',
    });

    expect(insecure.success).toBe(false);
    if (!insecure.success) {
      expect(insecure.error.issues[0].message).toBe(
        'Document URL must be a valid secure URL starting with https://'
      );
    }

    const invalid = applicationSchema.safeParse({
      businessName: 'Addis Live',
      documentUrl: 'ftp://files.example.com/doc.pdf',
    });
    expect(invalid.success).toBe(false);
  });
});

