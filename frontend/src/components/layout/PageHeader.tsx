import React from 'react';
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs';
import { cn } from '@/lib/utils/cn';

export interface PageHeaderProps {
  title: string;
  kicker?: string;
  description?: string;
  variant?: 'default' | 'organizer' | 'admin' | 'attendee';
  actions?: React.ReactNode;
  showBreadcrumbs?: boolean;
  className?: string;
}

/**
 * Universal view header component rendering kicker tag, title typography,
 * optional action buttons, and contextual breadcrumbs.
 *
 * @param {PageHeaderProps} props Component properties
 * @returns {React.ReactElement} Structured view header
 */
export function PageHeader({
  title,
  kicker,
  description,
  variant = 'default',
  actions,
  showBreadcrumbs = true,
  className,
}: PageHeaderProps): React.ReactElement {
  const kickerClass = {
    default: 'attendee-kicker',
    attendee: 'attendee-kicker',
    organizer: 'org-kicker',
    admin: 'admin-kicker',
  }[variant];

  const kickerBarClass = {
    default: 'attendee-kicker-bar',
    attendee: 'attendee-kicker-bar',
    organizer: 'org-kicker-bar',
    admin: 'admin-kicker-bar',
  }[variant];

  const kickerTextClass = {
    default: 'attendee-kicker-text',
    attendee: 'attendee-kicker-text',
    organizer: 'org-kicker-text',
    admin: 'admin-kicker-text',
  }[variant];

  const titleClass = {
    default: 'text-2xl sm:text-3xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]',
    attendee: 'attendee-hero-title',
    organizer: 'org-title',
    admin: 'admin-hero-title',
  }[variant];

  return (
    <div className={cn('mb-6 sm:mb-8', className)}>
      {showBreadcrumbs && <Breadcrumbs className="mb-3" />}

      {kicker && (
        <div className={kickerClass}>
          <span className={kickerBarClass} aria-hidden="true" />
          <span className={kickerTextClass}>{kicker}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={titleClass}>{title}</h1>
          {description && (
            <p className="mt-1 text-sm text-[var(--muted)] font-mono max-w-2xl">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
      </div>
    </div>
  );
}

