import React from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { cn } from '@/lib/utils/cn';

/**
 * Props accepted by the administrative page shell.
 */
export interface AdminPageShellProps {
  title: string;
  kicker?: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Provides the shared administrative page heading and content spacing. Data
 * states are applied by the consumer inside the content region.
 *
 * @param {AdminPageShellProps} props Header metadata and page content
 * @returns {React.ReactElement} Structured administrative page shell
 */
export function AdminPageShell({
  title,
  kicker,
  description,
  actions,
  className,
  children,
}: AdminPageShellProps): React.ReactElement {
  return (
    <div className={cn('space-y-6 sm:space-y-8', className)}>
      <PageHeader
        title={title}
        kicker={kicker}
        description={description}
        actions={actions}
        variant="admin"
        showBreadcrumbs={false}
      />
      {children}
    </div>
  );
}
