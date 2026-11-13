import Decimal from 'decimal.js';

export type DecimalInstance = Decimal.Instance;
export type DecimalValue = Decimal.Value;

export const DEFAULT_CURRENCY = 'ETB';

/**
 * Converts a string, number, or Decimal value into a Decimal instance safely.
 */
export function toDecimal(
  value: string | number | Decimal.Value | null | undefined
): Decimal.Instance {
  if (value === null || value === undefined || value === '') {
    return new Decimal(0);
  }
  try {
    return new Decimal(value);
  } catch {
    return new Decimal(0);
  }
}

/**
 * Formats a monetary value into a human-readable string with currency code.
 */
export function formatMoney(
  amount: string | number | Decimal.Value | null | undefined,
  options: {
    currency?: string;
    includeFree?: boolean;
    decimals?: number;
  } = {}
): string {
  const { currency = DEFAULT_CURRENCY, includeFree = true, decimals = 2 } = options;
  const dec = toDecimal(amount);

  if (includeFree && dec.isZero()) {
    return 'Free';
  }

  const formattedNumber = dec.toFixed(decimals);
  return `${formattedNumber} ${currency}`;
}

/**
 * Calculates line-item total multiplying unit price by quantity.
 */
export function calculateSubtotal(
  unitPrice: string | number | Decimal.Value,
  quantity: number
): Decimal.Instance {
  const price = toDecimal(unitPrice);
  const qty = new Decimal(Math.max(0, quantity));
  return price.mul(qty);
}

/**
 * Formats line-item total directly into a currency string.
 */
export function formatSubtotal(
  unitPrice: string | number | Decimal.Value,
  quantity: number,
  currency = DEFAULT_CURRENCY
): string {
  const subtotal = calculateSubtotal(unitPrice, quantity);
  return formatMoney(subtotal, { currency });
}

/**
 * Validates whether a value represents a valid non-negative price with at most 2 decimal places.
 */
export function isValidPrice(value: string | number): boolean {
  try {
    const dec = new Decimal(value);
    if (dec.isNegative() || !dec.isFinite()) {
      return false;
    }
    const decimalPlaces = dec.decimalPlaces();
    return decimalPlaces <= 2;
  } catch {
    return false;
  }
}
