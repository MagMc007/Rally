'use client';

import React, { useState } from 'react';
import { Search, X, SlidersHorizontal, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { EVENT_CATEGORIES } from '@/lib/constants/categories';
import type { EventCategory } from '@/types/common';
import { useEventFilters } from '../hooks/useEventFilters';

export interface EventFiltersProps extends React.HTMLAttributes<HTMLDivElement> {
  searchInputValue?: string;
  selectedCategory?: EventCategory;
  selectedCity?: string;
  hasActiveFilters?: boolean;
  onSearchChange?: (val: string) => void;
  onCategoryChange?: (category: EventCategory | 'ALL') => void;
  onCityChange?: (city: string | undefined) => void;
  onClearFilters?: () => void;
}

const COMMON_CITIES = ['Addis Ababa', 'Hawassa', 'Bahir Dar', 'Adama', 'Bishoftu'];

/**
 * Interactive filter toolbar providing debounced keyword search, category pills,
 * city location selection, and filter reset controls.
 *
 * @param {EventFiltersProps} props Component properties or overrides
 * @returns {React.ReactElement} Filter toolbar component
 */
export function EventFilters({
  searchInputValue: propSearch,
  selectedCategory: propCategory,
  selectedCity: propCity,
  hasActiveFilters: propHasActive,
  onSearchChange: propOnSearchChange,
  onCategoryChange: propOnCategoryChange,
  onCityChange: propOnCityChange,
  onClearFilters: propOnClear,
  className,
  ...props
}: EventFiltersProps): React.ReactElement {
  const hookFilters = useEventFilters();

  const searchInputValue = propSearch !== undefined ? propSearch : hookFilters.searchInputValue;
  const selectedCategory = propCategory !== undefined ? propCategory : hookFilters.filters.category;
  const selectedCity = propCity !== undefined ? propCity : hookFilters.filters.city;
  const hasActiveFilters = propHasActive !== undefined ? propHasActive : hookFilters.hasActiveFilters;

  const handleSearchChange = propOnSearchChange || hookFilters.setSearch;
  const handleCategoryChange = propOnCategoryChange || hookFilters.setCategory;
  const handleCityChange = propOnCityChange || hookFilters.setCity;
  const handleClear = propOnClear || hookFilters.clearFilters;

  const [showLocationFilter, setShowLocationFilter] = useState(Boolean(selectedCity));

  return (
    <div className={cn('space-y-4 mb-8', className)} {...props}>
      {/* Primary Search & Category Row */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Keyword Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none"
          />
          <input
            type="text"
            value={searchInputValue}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by event, artist, venue, or district..."
            className="w-full pl-10 pr-9 py-2.5 rounded-full bg-[var(--surface)] border border-[var(--line)] text-sm text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--fg)] transition-colors shadow-sm"
          />
          {searchInputValue && (
            <button
              type="button"
              onClick={() => handleSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--muted)] hover:text-[var(--fg)] transition-colors"
              aria-label="Clear search input"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Secondary Filter Toggle & Clear Actions */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setShowLocationFilter((prev) => !prev)}
            className={cn(
              'px-3.5 py-2 rounded-full border text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors',
              showLocationFilter || selectedCity
                ? 'bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)] font-bold'
                : 'bg-[var(--surface)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)]'
            )}
          >
            <SlidersHorizontal size={13} />
            <span>{selectedCity || 'City'}</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClear}
              className="px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-mono uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] transition-colors flex items-center gap-1"
            >
              <X size={13} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Category Pill List */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
        <button
          type="button"
          onClick={() => handleCategoryChange('ALL')}
          className={cn(
            'px-3.5 py-1.5 rounded-full text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all flex-shrink-0',
            !selectedCategory
              ? 'bg-[var(--fg)] text-[var(--bg)] font-bold shadow-sm'
              : 'bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)]'
          )}
        >
          All
        </button>

        {EVENT_CATEGORIES.map((category) => {
          const isSelected = selectedCategory === category.value;
          return (
            <button
              key={category.value}
              type="button"
              onClick={() => handleCategoryChange(isSelected ? 'ALL' : category.value)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all flex-shrink-0',
                isSelected
                  ? 'bg-[var(--fg)] text-[var(--bg)] font-bold shadow-sm'
                  : 'bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)]'
              )}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      {/* Expandable City Selection Bar */}
      {showLocationFilter && (
        <div className="flex items-center gap-2 pt-2 border-t border-[var(--line)] overflow-x-auto pb-1">
          <div className="flex items-center gap-1 text-[var(--muted)] text-xs font-mono uppercase flex-shrink-0 mr-1">
            <MapPin size={13} />
            <span>City:</span>
          </div>
          <button
            type="button"
            onClick={() => handleCityChange(undefined)}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-mono transition-colors flex-shrink-0',
              !selectedCity
                ? 'bg-[var(--fg)] text-[var(--bg)] font-bold'
                : 'bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)]'
            )}
          >
            All Cities
          </button>
          {COMMON_CITIES.map((city) => {
            const isCitySelected = selectedCity === city;
            return (
              <button
                key={city}
                type="button"
                onClick={() => handleCityChange(isCitySelected ? undefined : city)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-mono transition-colors flex-shrink-0',
                  isCitySelected
                    ? 'bg-[var(--fg)] text-[var(--bg)] font-bold'
                    : 'bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)]'
                )}
              >
                {city}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

