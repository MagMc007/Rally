'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';

export interface BreadcrumbsProps {
  className?: string;
  rootLabel?: string;
  rootHref?: string;
}

interface CrumbItem {
  label: string;
  href: string;
  isCurrent: boolean;
}

const SEGMENT_LABEL_MAP: Record<string, string> = {
  organizer: 'Dashboard',
  admin: 'Admin',
  dashboard: 'Dashboard',
  events: 'Events',
  new: 'New Event',
  edit: 'Edit',
  'check-in': 'Check-In Scanner',
  sales: 'Sales',
  attendees: 'Attendees',
  analytics: 'Analytics',
  verification: 'Verification',
  settings: 'Settings',
  users: 'Users',
  organizers: 'Applications',
  applications: 'Applications',
  moderation: 'Moderation',
  transactions: 'Transactions',
  settlements: 'Settlements & Fees',
  'platform-fees': 'Platform Fees',
  'audit-logs': 'Audit Logs',
  'my-tickets': 'My Tickets',
  orders: 'Orders',
  profile: 'Profile',
  'become-organizer': 'Become an Organizer',
};

/**
 * Formats a raw URL pathname segment into a user-friendly breadcrumb label.
 *
 * @param {string} segment URL pathname segment
 * @returns {string} Human-readable breadcrumb label
 */
export function formatSegmentLabel(segment: string): string {
  const normalized = segment.toLowerCase();
  if (SEGMENT_LABEL_MAP[normalized]) {
    return SEGMENT_LABEL_MAP[normalized];
  }

  // Handle UUID or ID segments
  if (/^[0-9a-f]{8}-[0-9a-f]{4}/i.test(segment) || /^[0-9a-f]{20,}/i.test(segment)) {
    return 'Details';
  }

  return segment
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Dynamically generates a breadcrumb navigation trail derived from the current URL path.
 *
 * @param {BreadcrumbsProps} props Component properties
 * @returns {React.ReactElement | null} Accessible breadcrumb navigation
 */
export function Breadcrumbs({
  className,
  rootLabel,
  rootHref,
}: BreadcrumbsProps): React.ReactElement | null {
  const pathname = usePathname();

  if (!pathname) {
    return null;
  }

  const rawSegments = pathname.split('?')[0].split('/').filter(Boolean);

  if (rawSegments.length <= 1 && !rootLabel) {
    return null;
  }

  const crumbs: CrumbItem[] = [];

  // Determine root destination based on path prefix
  const isOrganizer = rawSegments[0] === 'organizer';
  const isAdmin = rawSegments[0] === 'admin';

  if (rootLabel && rootHref) {
    crumbs.push({
      label: rootLabel,
      href: rootHref,
      isCurrent: pathname === rootHref,
    });
  } else if (isOrganizer) {
    crumbs.push({
      label: 'Dashboard',
      href: '/organizer/dashboard',
      isCurrent: pathname === '/organizer/dashboard',
    });
  } else if (isAdmin) {
    crumbs.push({
      label: 'Overview',
      href: '/admin/dashboard',
      isCurrent: pathname === '/admin/dashboard',
    });
  }

  let accumulatedPath = isOrganizer || isAdmin ? `/${rawSegments[0]}` : '';

  const relevantSegments = isOrganizer || isAdmin ? rawSegments.slice(1) : rawSegments;

  relevantSegments.forEach((segment, index) => {
    // Skip redundant 'dashboard' segment if root crumb already represents it
    if ((isOrganizer || isAdmin) && segment === 'dashboard') {
      return;
    }

    accumulatedPath += `/${segment}`;
    const isCurrent = index === relevantSegments.length - 1;

    crumbs.push({
      label: formatSegmentLabel(segment),
      href: accumulatedPath,
      isCurrent,
    });
  });

  if (crumbs.length <= 1) {
    return null;
  }

  return (
    <nav aria-label="Breadcrumbs" className={cn('breadcrumbs-wrap', className)}>
      <ol className="breadcrumbs-list">
        {crumbs.map((crumb, idx) => (
          <li key={crumb.href} className="breadcrumbs-item">
            {idx > 0 && (
              <span className="breadcrumbs-separator" aria-hidden="true">
                /
              </span>
            )}
            {crumb.isCurrent ? (
              <span className="breadcrumbs-current" aria-current="page">
                {crumb.label}
              </span>
            ) : (
              <Link href={crumb.href} className="breadcrumbs-link">
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

