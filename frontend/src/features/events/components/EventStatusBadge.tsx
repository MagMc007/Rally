import React from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { EventStatus } from '@/types/common';

export interface EventStatusBadgeProps {
  status: EventStatus | string | null | undefined;
  className?: string;
  size?: 'sm' | 'md';
}

/**
 * Status indicator badge specialized for event lifecycle states.
 *
 * @param {EventStatusBadgeProps} props Component properties
 * @returns {React.ReactElement} Formatted event status badge
 */
export function EventStatusBadge({
  status,
  className,
  size = 'md',
}: EventStatusBadgeProps): React.ReactElement {
  return (
    <StatusBadge
      status={status}
      type="event"
      size={size}
      className={className}
    />
  );
}
