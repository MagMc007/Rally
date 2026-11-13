import { format, formatDistanceToNow, isPast, parseISO } from 'date-fns';
import { TZDate } from '@date-fns/tz';

export const DEFAULT_TIMEZONE =
  process.env.NEXT_PUBLIC_EVENT_TIMEZONE || 'Africa/Addis_Ababa';

/**
 * Converts a date input into a TZDate in the specified target timezone.
 */
export function toZonedDate(
  dateInput: string | Date | number | null | undefined,
  timeZone = DEFAULT_TIMEZONE
): TZDate {
  if (!dateInput) {
    return new TZDate(new Date(), timeZone);
  }
  if (typeof dateInput === 'string') {
    return new TZDate(parseISO(dateInput), timeZone);
  }
  if (typeof dateInput === 'number') {
    return new TZDate(dateInput, timeZone);
  }
  return new TZDate(dateInput, timeZone);
}

/**
 * Formats a date string or object into a formatted string within the configured timezone.
 */
export function formatDate(
  dateInput: string | Date | number | null | undefined,
  pattern = 'MMM d, yyyy',
  timeZone = DEFAULT_TIMEZONE
): string {
  if (!dateInput) return '';
  try {
    const zoned = toZonedDate(dateInput, timeZone);
    return format(zoned, pattern);
  } catch {
    return '';
  }
}

/**
 * Formats a date with time.
 */
export function formatDateTime(
  dateInput: string | Date | number | null | undefined,
  pattern = 'MMM d, yyyy • HH:mm',
  timeZone = DEFAULT_TIMEZONE
): string {
  return formatDate(dateInput, pattern, timeZone);
}

/**
 * Formats start and end dates into a concise range string.
 * e.g. "Nov 15, 2026 • 09:00 - 18:00" if same day, or "Nov 15, 2026, 09:00 - Nov 16, 2026, 18:00" if multi-day.
 */
export function formatDateTimeRange(
  startAt: string | Date | null | undefined,
  endAt: string | Date | null | undefined,
  timeZone = DEFAULT_TIMEZONE
): string {
  if (!startAt) return '';
  try {
    const startZoned = toZonedDate(startAt, timeZone);

    if (!endAt) {
      return format(startZoned, 'MMM d, yyyy • HH:mm');
    }

    const endZoned = toZonedDate(endAt, timeZone);
    const sameDay =
      startZoned.getFullYear() === endZoned.getFullYear() &&
      startZoned.getMonth() === endZoned.getMonth() &&
      startZoned.getDate() === endZoned.getDate();

    if (sameDay) {
      return `${format(startZoned, 'MMM d, yyyy • HH:mm')} – ${format(endZoned, 'HH:mm')}`;
    }

    return `${format(startZoned, 'MMM d, yyyy HH:mm')} – ${format(endZoned, 'MMM d, yyyy HH:mm')}`;
  } catch {
    return '';
  }
}

/**
 * Formats a date relative to now (e.g. "2 days ago", "in 3 hours").
 */
export function formatRelative(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '';
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput;
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return '';
  }
}

/**
 * Checks whether the given date is in the past.
 */
export function isEventPast(dateInput: string | Date | null | undefined): boolean {
  if (!dateInput) return false;
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput;
    return isPast(date);
  } catch {
    return false;
  }
}

/**
 * Formats a date into "YYYY-MM-DDTHH:mm" format for datetime-local form inputs.
 */
export function toInputDateTime(
  dateInput: string | Date | number | null | undefined,
  timeZone = DEFAULT_TIMEZONE
): string {
  if (!dateInput) return '';
  try {
    const zoned = toZonedDate(dateInput, timeZone);
    return format(zoned, "yyyy-MM-dd'T'HH:mm");
  } catch {
    return '';
  }
}
