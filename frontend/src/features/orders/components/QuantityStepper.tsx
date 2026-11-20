'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface QuantityStepperProps {
  value: number;
  max: number;
  min?: number;
  disabled?: boolean;
  onChange: (next: number) => void;
}

/**
 * Renders a pill-shaped quantity control bound to the per-order ticket ceiling.
 *
 * @param {QuantityStepperProps} props Current quantity, bounds and change handler
 * @returns {React.ReactElement} Accessible increment and decrement controls
 */
export function QuantityStepper({
  value,
  max,
  min = 0,
  disabled = false,
  onChange,
}: QuantityStepperProps): React.ReactElement {
  const canDecrease = !disabled && value > min;
  const canIncrease = !disabled && value < max;

  return (
    <div
      role="group"
      aria-label="Ticket quantity"
      className="inline-flex items-center gap-3 rounded-full border border-[var(--line)] bg-[var(--bg)] px-2 py-1"
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={!canDecrease}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full transition-opacity',
          canDecrease ? 'hover:bg-[var(--surface)]' : 'cursor-not-allowed opacity-30'
        )}
      >
        <Minus size={14} />
      </button>
      <span
        aria-live="polite"
        className="min-w-[1.5rem] text-center font-mono text-sm tabular-nums text-[var(--fg)]"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={!canIncrease}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full transition-opacity',
          canIncrease ? 'hover:bg-[var(--surface)]' : 'cursor-not-allowed opacity-30'
        )}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
