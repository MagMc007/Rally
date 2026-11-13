import React from 'react';
import type Decimal from 'decimal.js';
import { formatMoney, toDecimal, DEFAULT_CURRENCY } from '@/lib/utils/money';
import { cn } from '@/lib/utils/cn';

export interface MoneyProps extends React.HTMLAttributes<HTMLSpanElement> {
  amount: string | number | Decimal.Value | null | undefined;
  currency?: string;
  includeFree?: boolean;
  freeLabel?: string;
  decimals?: number;
}

export function Money({
  amount,
  currency = DEFAULT_CURRENCY,
  includeFree = true,
  freeLabel = 'Free',
  decimals = 2,
  className,
  ...props
}: MoneyProps) {
  const dec = toDecimal(amount);

  if (includeFree && dec.isZero()) {
    return (
      <span
        className={cn(
          'inline-flex items-center font-mono font-bold text-emerald-400 uppercase tracking-wider',
          className
        )}
        {...props}
      >
        {freeLabel}
      </span>
    );
  }

  const formatted = formatMoney(dec, { currency, includeFree: false, decimals });

  return (
    <span
      className={cn('font-mono font-medium tracking-tight text-[var(--fg)]', className)}
      {...props}
    >
      {formatted}
    </span>
  );
}
