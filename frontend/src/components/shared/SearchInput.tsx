'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  debounceMs?: number;
}

export function SearchInput({
  value,
  defaultValue = '',
  onChange,
  debounceMs = 300,
  placeholder = 'Search...',
  className,
  ...props
}: SearchInputProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    if (!onChange) return;

    const handler = setTimeout(() => {
      onChange(currentValue);
    }, debounceMs);

    return () => clearTimeout(handler);
  }, [currentValue, onChange, debounceMs]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isControlled) {
      setInternalValue(e.target.value);
    } else if (onChange) {
      onChange(e.target.value);
    }
  };

  const handleClear = () => {
    if (!isControlled) {
      setInternalValue('');
    }
    if (onChange) {
      onChange('');
    }
  };

  return (
    <div className={cn('relative flex items-center w-full', className)}>
      <Search className="absolute left-3.5 h-4 w-4 text-[var(--muted)] pointer-events-none" />
      <input
        type="text"
        value={currentValue}
        onChange={handleChange}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] pl-10 pr-9 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--muted)] transition-colors focus:border-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--fg)]"
        {...props}
      />
      {currentValue && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-3 flex h-4 w-4 items-center justify-center text-[var(--muted)] hover:text-[var(--fg)] transition-colors cursor-pointer"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
