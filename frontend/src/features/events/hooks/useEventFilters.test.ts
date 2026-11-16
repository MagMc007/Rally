import { describe, it, expect } from 'vitest';
import { buildEventFilterParams, parseEventFilters } from './useEventFilters';

describe('Event Filter Serialization & Normalization', () => {
  describe('parseEventFilters', () => {
    it('normalizes search parameter strings into structured query objects', () => {
      const rawQuery = 'search=tech&category=CONFERENCE&city=Addis%20Ababa&page=3&limit=15';
      const parsed = parseEventFilters(rawQuery);

      expect(parsed.search).toBe('tech');
      expect(parsed.category).toBe('CONFERENCE');
      expect(parsed.city).toBe('Addis Ababa');
      expect(parsed.page).toBe(3);
      expect(parsed.limit).toBe(15);
    });

    it('supplies default fallback values when pagination or filters are omitted', () => {
      const parsed = parseEventFilters('');

      expect(parsed.search).toBeUndefined();
      expect(parsed.category).toBeUndefined();
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(20);
    });
  });

  describe('buildEventFilterParams', () => {
    it('appends new parameters while resetting the page parameter by default', () => {
      const current = 'category=MUSIC&page=4';
      const updated = buildEventFilterParams(current, { city: 'Hawassa' }, true);

      expect(updated).toBe('category=MUSIC&city=Hawassa');
    });

    it('removes keys when their updated values are undefined, null, or empty string', () => {
      const current = 'search=festival&category=MUSIC&city=Adama';
      const updated = buildEventFilterParams(current, { search: '', city: undefined }, false);

      expect(updated).toBe('category=MUSIC');
    });

    it('deletes category parameter when ALL sentinel value is passed', () => {
      const current = 'category=TECHNOLOGY&city=Addis+Ababa';
      const updated = buildEventFilterParams(current, { category: 'ALL' }, true);

      expect(updated).toBe('city=Addis+Ababa');
    });

    it('preserves existing filters when only page number changes', () => {
      const current = 'category=SPORTS&city=Bishoftu';
      const updated = buildEventFilterParams(current, { page: 3 }, false);

      expect(updated).toBe('category=SPORTS&city=Bishoftu&page=3');
    });

    it('clears page parameter when page number is 1 or less', () => {
      const current = 'category=ARTS&page=3';
      const updated = buildEventFilterParams(current, { page: undefined }, false);

      expect(updated).toBe('category=ARTS');
    });
  });
});
