import React from 'react';
import { Badge } from '@/components/ui/badge';
import type { UserRole } from '@/types/common';

export interface RoleBadgeProps {
  role?: UserRole | null;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Standardized badge indicator rendering user privilege levels.
 *
 * @param {RoleBadgeProps} props Component properties containing the user role
 * @returns {React.ReactElement} Styled badge representing the user role
 */
export function RoleBadge({ role = 'USER', size = 'sm', className }: RoleBadgeProps): React.ReactElement {
  switch (role) {
    case 'ADMIN':
      return (
        <Badge variant="warning" size={size} dot className={className}>
          Admin
        </Badge>
      );
    case 'ORGANIZER':
      return (
        <Badge variant="success" size={size} dot className={className}>
          Organizer
        </Badge>
      );
    case 'USER':
    default:
      return (
        <Badge variant="neutral" size={size} className={className}>
          Attendee
        </Badge>
      );
  }
}

