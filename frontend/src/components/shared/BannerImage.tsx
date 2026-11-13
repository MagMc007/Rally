'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Calendar } from 'lucide-react';
import { sanitizeUrl } from '@/lib/utils/url';
import { cn } from '@/lib/utils/cn';

export interface BannerImageProps extends React.HTMLAttributes<HTMLDivElement> {
  src: string | null | undefined;
  alt: string;
  aspectRatio?: 'video' | 'wide' | 'square' | 'auto';
  priority?: boolean;
}

export function BannerImage({
  src,
  alt,
  aspectRatio = 'video',
  priority = false,
  className,
  ...props
}: BannerImageProps) {
  const [hasError, setHasError] = useState(false);
  const sanitized = sanitizeUrl(src);

  const aspectClass = {
    video: 'aspect-video',
    wide: 'aspect-[21/9]',
    square: 'aspect-square',
    auto: '',
  }[aspectRatio];

  const showPlaceholder = !sanitized || hasError;

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] select-none',
        aspectClass,
        className
      )}
      {...props}
    >
      {!showPlaceholder ? (
        <Image
          src={sanitized}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          className="object-cover transition-transform duration-500 hover:scale-105"
          onError={() => setHasError(true)}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[var(--surface)] to-[var(--band)] p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] mb-2 shadow-inner">
            <Calendar className="h-6 w-6 stroke-[1.5]" />
          </div>
          <span className="text-xs font-mono font-medium uppercase tracking-wider text-[var(--muted)] max-w-[200px] truncate">
            {alt || 'Rally Event'}
          </span>
        </div>
      )}
    </div>
  );
}

