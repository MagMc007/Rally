'use client';

import React from 'react';
import { Search } from 'lucide-react';
import type { EventCategory } from '@/types/common';
import { useEventFilters } from '../hooks/useEventFilters';

export interface EventFiltersProps {
  searchInputValue?: string;
  selectedCategory?: EventCategory;
  selectedCity?: string;
  selectedWhen?: string;
  onSearchChange?: (val: string) => void;
  onCategoryChange?: (category: EventCategory | 'ALL') => void;
  onCityChange?: (city: string) => void;
  onWhenChange?: (when: string) => void;
}

const CATEGORY_ITEMS: { label: string; value: EventCategory | 'ALL' }[] = [
  { label: 'ALL', value: 'ALL' },
  { label: 'CONFERENCE', value: 'CONFERENCE' },
  { label: 'WORKSHOP', value: 'WORKSHOP' },
  { label: 'CONCERT', value: 'CONCERT' },
  { label: 'MUSIC', value: 'MUSIC' },
  { label: 'TECHNOLOGY', value: 'TECHNOLOGY' },
  { label: 'BUSINESS', value: 'BUSINESS' },
  { label: 'ARTS', value: 'ARTS' },
  { label: 'EXHIBITION', value: 'EXHIBITION' },
  { label: 'SPORTS', value: 'SPORTS' },
  { label: 'NETWORKING', value: 'NETWORKING' },
  { label: 'COMMUNITY', value: 'COMMUNITY' },
  { label: 'EDUCATION', value: 'EDUCATION' },
  { label: 'ENTERTAINMENT', value: 'ENTERTAINMENT' },
  { label: 'OTHER', value: 'OTHER' },
];

/**
 * Filter toolbar strictly matching the Rally discovery aesthetic.
 * Renders full-width pill search, horizontal category pills, and secondary dropdown selectors.
 *
 * @param {EventFiltersProps} props Filter properties and callbacks
 * @returns {React.ReactElement} Discovery filter toolbar
 */
export function EventFilters({
  searchInputValue: propSearch,
  selectedCategory: propCategory,
  selectedCity: propCity,
  selectedWhen: propWhen = 'Any date',
  onSearchChange: propOnSearchChange,
  onCategoryChange: propOnCategoryChange,
  onCityChange: propOnCityChange,
  onWhenChange: propOnWhenChange,
}: EventFiltersProps): React.ReactElement {
  const hookFilters = useEventFilters();

  const searchInputValue = propSearch !== undefined ? propSearch : hookFilters.searchInputValue;
  const selectedCategory = propCategory !== undefined ? propCategory : hookFilters.filters.category;
  const selectedCity = propCity !== undefined ? propCity : hookFilters.filters.city || 'All cities';

  const handleSearchChange = propOnSearchChange || hookFilters.setSearch;
  const handleCategoryChange = propOnCategoryChange || hookFilters.setCategory;
  const handleCityChange = (city: string) => {
    if (propOnCityChange) {
      propOnCityChange(city);
    } else {
      hookFilters.setCity(city === 'All cities' ? undefined : city);
    }
  };

  return (
    <div className="discovery-filters-container">
      {/* Search Bar */}
      <div className="discovery-search-wrapper">
        <Search size={18} className="discovery-search-icon" />
        <input
          type="text"
          value={searchInputValue}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search events, venues, organizers"
          className="discovery-search-input"
        />
      </div>

      {/* Category Filter Pills */}
      <div className="discovery-category-scroll">
        {CATEGORY_ITEMS.map((cat) => {
          const isActive =
            cat.value === 'ALL'
              ? !selectedCategory || selectedCategory === ('ALL' as unknown as EventCategory)
              : selectedCategory === cat.value;

          return (
            <button
              key={cat.label}
              type="button"
              className={`discovery-cat-pill ${isActive ? 'active' : ''}`}
              onClick={() => handleCategoryChange(cat.value)}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Secondary Filter Dropdowns */}
      <div className="discovery-filters-grid">
        <div className="discovery-filter-item">
          <label htmlFor="filter-city">CITY</label>
          <select
            id="filter-city"
            value={selectedCity}
            onChange={(e) => handleCityChange(e.target.value)}
            className="discovery-select"
          >
            <option value="All cities">All cities</option>
            <option value="Addis Ababa">Addis Ababa</option>
            <option value="Hawassa">Hawassa</option>
            <option value="Bahir Dar">Bahir Dar</option>
            <option value="Adama">Adama</option>
            <option value="Bishoftu">Bishoftu</option>
          </select>
        </div>

        <div className="discovery-filter-item">
          <label htmlFor="filter-category">CATEGORY</label>
          <select
            id="filter-category"
            value={selectedCategory || 'ALL'}
            onChange={(e) => handleCategoryChange(e.target.value as EventCategory | 'ALL')}
            className="discovery-select"
          >
            <option value="ALL">All categories</option>
            {CATEGORY_ITEMS.filter((cat) => cat.value !== 'ALL').map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="discovery-filter-item">
          <label htmlFor="filter-when">WHEN</label>
          <select
            id="filter-when"
            value={propWhen}
            onChange={(e) => propOnWhenChange?.(e.target.value)}
            className="discovery-select"
          >
            <option value="Any date">Any date</option>
            <option value="This weekend">This weekend</option>
            <option value="This month">This month</option>
          </select>
        </div>
      </div>
    </div>
  );
}
