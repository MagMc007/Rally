'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isRouteActive, type NavItem } from './nav-config';
import { cn } from '@/lib/utils/cn';

export interface SidebarNavProps {
  items: NavItem[];
  variant?: 'admin' | 'organizer';
  badges?: Record<string, number>;
  className?: string;
  onItemClick?: () => void;
}

/**
 * Reusable sidebar navigation list supporting active path highlighting,
 * notification counter badges, and responsive click handlers.
 *
 * @param {SidebarNavProps} props Component properties
 * @returns {React.ReactElement} Sidebar navigation links list
 */
export function SidebarNav({
  items,
  variant = 'organizer',
  badges,
  className,
  onItemClick,
}: SidebarNavProps): React.ReactElement {
  const pathname = usePathname();

  return (
    <nav className={cn('flex flex-col gap-1.5', className)} aria-label="Sidebar navigation">
      {items.map((item) => {
        const isActive = isRouteActive(pathname, item.href, item.exact);
        const Icon = item.icon;
        const badgeCount = item.badgeKey && badges ? badges[item.badgeKey] : undefined;

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onItemClick}
            className={cn(
              variant === 'admin' ? 'admin-sidebar-link' : 'organizer-sidebar-link',
              isActive && 'active'
            )}
            aria-current={isActive ? 'page' : undefined}
          >
            {variant === 'admin' ? (
              <>
                <span className="admin-sidebar-icon-wrap" aria-hidden="true">
                  <Icon size={14} />
                </span>
                <span className="admin-sidebar-label">{item.label}</span>
                {badgeCount !== undefined && badgeCount > 0 && (
                  <span className="admin-nav-counter-pill">{badgeCount}</span>
                )}
              </>
            ) : (
              <>
                <span className="sidebar-link-bullet" aria-hidden="true">
                  <Icon size={14} />
                </span>
                <span className="sidebar-link-text">{item.label}</span>
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

