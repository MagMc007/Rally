import React from 'react';
import { Calendar, Clock } from 'lucide-react';
import { formatDateTimeRange, formatDate, DEFAULT_TIMEZONE } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';

export interface EventDateTimeProps extends React.HTMLAttributes<HTMLDivElement> {
  startAt: string | Date | null | undefined;
  endAt?: string | Date | null | undefined;
  format?: 'range' | 'date-only' | 'badge';
  showIcon?: boolean;
  timeZone?: string;
}

export function EventDateTime({
  startAt,
  endAt,
  format = 'range',
  showIcon = true,
  timeZone = DEFAULT_TIMEZONE,
  className,
  ...props
}: EventDateTimeProps) {
  if (!startAt) return null;

  if (format === 'date-only') {
    const formatted = formatDate(startAt, 'MMM d, yyyy', timeZone);
    return (
      <div
        className={cn('inline-flex items-center gap-1.5 text-xs font-mono text-[var(--muted)]', className)}
        {...props}
      >
        {showIcon && <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-[var(--muted)]" />}
        <span>{formatted}</span>
      </div>
    );
  }

  if (format === 'badge') {
    const month = formatDate(startAt, 'MMM', timeZone);
    const day = formatDate(startAt, 'd', timeZone);
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center w-12 h-14 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-center p-1 font-mono select-none flex-shrink-0',
          className
        )}
        {...props}
      >
        <span className="text-[0.65rem] font-bold uppercase tracking-wider text-[var(--muted)]">
          {month}
        </span>
        <span className="text-lg font-black leading-tight text-[var(--fg)]">
          {day}
        </span>
      </div>
    );
  }

  const rangeText = formatDateTimeRange(startAt, endAt, timeZone);

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 text-xs font-mono text-[var(--muted)] tracking-wide',
        className
      )}
      {...props}
    >
      {showIcon && <Clock className="w-3.5 h-3.5 flex-shrink-0 text-[var(--muted)]" />}
      <span>{rangeText}</span>
    </div>
  );
}

