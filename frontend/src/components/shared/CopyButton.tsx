'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface CopyButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  value: string;
  label?: string;
}

/**
 * Copies a short value to the clipboard and briefly confirms the action.
 *
 * @param {CopyButtonProps} props Component properties
 * @param {string} props.value Text placed on the clipboard
 * @param {string} [props.label] Accessible label for the control
 * @returns {React.ReactElement} Clipboard control
 */
export function CopyButton({ value, label = 'Copy ticket code', className, ...props }: CopyButtonProps): React.ReactElement {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => {
        void handleCopy();
      }}
      aria-label={label}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)]',
        className
      )}
      {...props}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
