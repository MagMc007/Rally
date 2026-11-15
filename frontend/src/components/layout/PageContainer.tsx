import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  maxWidth?: 'default' | 'narrow' | 'wide' | 'full';
}

/**
 * Standard content wrapper providing consistent responsive boundaries across application shells.
 *
 * @param {PageContainerProps} props Component properties
 * @returns {React.ReactElement} Bounded layout container
 */
export function PageContainer({
  children,
  className,
  maxWidth = 'default',
}: PageContainerProps): React.ReactElement {
  const maxWidthClass = {
    default: 'max-w-[1140px]',
    narrow: 'max-w-[800px]',
    wide: 'max-w-[1440px]',
    full: 'max-w-none',
  }[maxWidth];

  return (
    <div className={cn('w-full mx-auto', maxWidthClass, className)}>
      {children}
    </div>
  );
}

