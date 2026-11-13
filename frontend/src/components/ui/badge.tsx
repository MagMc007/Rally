import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full font-mono font-medium uppercase tracking-wider transition-colors',
  {
    variants: {
      variant: {
        default:
          'border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)]',
        secondary:
          'border border-transparent bg-[var(--band-card)] text-[var(--band-fg)]',
        neutral:
          'border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]',
        success:
          'border border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
        warning:
          'border border-amber-500/30 bg-amber-500/10 text-amber-400',
        danger:
          'border border-rose-500/30 bg-rose-500/10 text-rose-400',
        info:
          'border border-sky-500/30 bg-sky-500/10 text-sky-400',
        rainbow:
          'border border-transparent bg-[var(--surface)] text-[var(--fg)] relative',
        outline:
          'border border-[var(--line)] text-[var(--muted)]',
      },
      size: {
        sm: 'px-2 py-0.5 text-[0.65rem]',
        md: 'px-2.5 py-1 text-xs',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, size, dot = false, children, ...props }: BadgeProps) {
  const getDotColor = () => {
    switch (variant) {
      case 'success':
        return 'bg-emerald-400';
      case 'warning':
        return 'bg-amber-400';
      case 'danger':
        return 'bg-rose-400';
      case 'info':
        return 'bg-sky-400';
      default:
        return 'bg-[var(--muted)]';
    }
  };

  return (
    <div className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot && (
        <span
          className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse', getDotColor())}
        />
      )}
      {children}
    </div>
  );
}

export { Badge, badgeVariants };

