import React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn } from '@/lib/utils/cn';

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant'> {
  status: string | null | undefined;
  type?: 'event' | 'order' | 'ticket' | 'payment' | 'moderation' | 'verification' | 'auto';
}

interface StatusConfig {
  variant: BadgeProps['variant'];
  label: string;
  dot?: boolean;
}

const EVENT_STATUS_MAP: Record<string, StatusConfig> = {
  DRAFT: { variant: 'neutral', label: 'Draft', dot: false },
  PUBLISHED: { variant: 'success', label: 'Published', dot: true },
  CLOSED: { variant: 'warning', label: 'Sold out', dot: false },
  CANCELLED: { variant: 'danger', label: 'Cancelled', dot: false },
  COMPLETED: { variant: 'info', label: 'Completed', dot: false },
};

const ORDER_STATUS_MAP: Record<string, StatusConfig> = {
  PENDING: { variant: 'warning', label: 'Pending Hold', dot: true },
  PAID: { variant: 'success', label: 'Confirmed', dot: false },
  // Holds that lapse are marked CANCELLED on the backend, but displayed as Expired
  CANCELLED: { variant: 'neutral', label: 'Expired', dot: false },
  EXPIRED: { variant: 'neutral', label: 'Expired', dot: false },
  REFUNDED: { variant: 'neutral', label: 'Refunded', dot: false },
};

const TICKET_STATUS_MAP: Record<string, StatusConfig> = {
  AVAILABLE: { variant: 'info', label: 'Available', dot: false },
  HELD: { variant: 'warning', label: 'Reserved', dot: true },
  VALID: { variant: 'success', label: 'Valid', dot: true },
  USED: { variant: 'neutral', label: 'Checked In', dot: false },
  CANCELLED: { variant: 'danger', label: 'Cancelled', dot: false },
};

const PAYMENT_STATUS_MAP: Record<string, StatusConfig> = {
  PENDING: { variant: 'warning', label: 'Processing', dot: true },
  SUCCESS: { variant: 'success', label: 'Paid', dot: false },
  FAILED: { variant: 'danger', label: 'Failed', dot: false },
  REFUNDED: { variant: 'neutral', label: 'Refunded', dot: false },
};

const MODERATION_STATUS_MAP: Record<string, StatusConfig> = {
  APPROVED: { variant: 'success', label: 'Approved', dot: false },
  FLAGGED: { variant: 'warning', label: 'Flagged', dot: true },
  REMOVED: { variant: 'danger', label: 'Removed', dot: false },
};

const VERIFICATION_STATUS_MAP: Record<string, StatusConfig> = {
  PENDING: { variant: 'warning', label: 'Under Review', dot: true },
  APPROVED: { variant: 'success', label: 'Verified', dot: false },
  REJECTED: { variant: 'danger', label: 'Declined', dot: false },
};

function resolveConfig(status: string, type: StatusBadgeProps['type']): StatusConfig {
  const normalized = status.toUpperCase();

  if (type === 'event' && EVENT_STATUS_MAP[normalized]) return EVENT_STATUS_MAP[normalized];
  if (type === 'order' && ORDER_STATUS_MAP[normalized]) return ORDER_STATUS_MAP[normalized];
  if (type === 'ticket' && TICKET_STATUS_MAP[normalized]) return TICKET_STATUS_MAP[normalized];
  if (type === 'payment' && PAYMENT_STATUS_MAP[normalized]) return PAYMENT_STATUS_MAP[normalized];
  if (type === 'moderation' && MODERATION_STATUS_MAP[normalized]) return MODERATION_STATUS_MAP[normalized];
  if (type === 'verification' && VERIFICATION_STATUS_MAP[normalized]) return VERIFICATION_STATUS_MAP[normalized];

  // Auto-detection lookup across all maps
  if (EVENT_STATUS_MAP[normalized]) return EVENT_STATUS_MAP[normalized];
  if (ORDER_STATUS_MAP[normalized]) return ORDER_STATUS_MAP[normalized];
  if (TICKET_STATUS_MAP[normalized]) return TICKET_STATUS_MAP[normalized];
  if (MODERATION_STATUS_MAP[normalized]) return MODERATION_STATUS_MAP[normalized];
  if (VERIFICATION_STATUS_MAP[normalized]) return VERIFICATION_STATUS_MAP[normalized];

  // Defensive fallback for unknown or leaked values (never crashes)
  return {
    variant: 'neutral',
    label: normalized.replace(/_/g, ' '),
    dot: false,
  };
}

export function StatusBadge({
  status,
  type = 'auto',
  className,
  size = 'md',
  ...props
}: StatusBadgeProps) {
  if (!status) {
    return (
      <Badge variant="neutral" size={size} className={className} {...props}>
        Unknown
      </Badge>
    );
  }

  const config = resolveConfig(status, type);

  return (
    <Badge
      variant={config.variant}
      size={size}
      dot={config.dot}
      className={cn('tracking-wider', className)}
      {...props}
    >
      {config.label}
    </Badge>
  );
}

