import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-xs font-mono font-bold uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--fg)] text-[var(--bg)] hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] hover:border-transparent shadow-sm active:scale-[0.98]',
        secondary:
          'bg-[var(--surface)] text-[var(--fg)] border border-[var(--line)] hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] hover:border-transparent',
        outline:
          'border border-[var(--line)] bg-transparent text-[var(--fg)] hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] hover:border-transparent',
        ghost:
          'text-[var(--muted)] hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)]',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
        pill:
          'pill',
        rainbow:
          'bg-[var(--rainbow)] text-[var(--on-rainbow)] hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] shadow-md active:scale-[0.98]',
      },
      size: {
        default: 'h-10 px-4 py-2.5',
        sm: 'h-8 px-3 text-[0.7rem]',
        lg: 'h-12 px-6 text-sm',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, isLoading = false, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <svg
              className="animate-spin -ml-1 mr-2 h-3.5 w-3.5"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };

