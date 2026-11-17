import { describe, it, expect } from 'vitest';
import { profileSchema } from './profileSchema';

describe('profileSchema', () => {
  it('validates a valid profile input with name and lowercase username', () => {
    const result = profileSchema.safeParse({
      name: 'Selam Tadesse',
      username: 'selam_t',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('Selam Tadesse');
      expect(result.data.username).toBe('selam_t');
    }
  });

  it('transforms uppercase characters in username to lowercase', () => {
    const result = profileSchema.safeParse({
      name: 'Selam Tadesse',
      username: 'Selam_Tadesse99',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.username).toBe('selam_tadesse99');
    }
  });

  it('allows an empty or omitted username', () => {
    const withEmpty = profileSchema.safeParse({
      name: 'Selam Tadesse',
      username: '',
    });
    expect(withEmpty.success).toBe(true);

    const omitted = profileSchema.safeParse({
      name: 'Selam Tadesse',
    });
    expect(omitted.success).toBe(true);
  });

  it('rejects an empty name', () => {
    const result = profileSchema.safeParse({
      name: '   ',
      username: 'selam',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Full name cannot be empty');
    }
  });

  it('rejects usernames shorter than 3 characters', () => {
    const result = profileSchema.safeParse({
      name: 'Selam Tadesse',
      username: 'ab',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Username must be between 3 and 30 characters');
    }
  });

  it('rejects usernames longer than 30 characters', () => {
    const result = profileSchema.safeParse({
      name: 'Selam Tadesse',
      username: 'a'.repeat(31),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Username must be between 3 and 30 characters');
    }
  });

  it('rejects usernames with invalid characters (symbols or spaces)', () => {
    const result = profileSchema.safeParse({
      name: 'Selam Tadesse',
      username: 'selam-tadesse!',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        'Username may only contain lowercase letters, numbers, and underscores'
      );
    }
  });
});

