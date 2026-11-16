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
  selectedPrice?: string;
  selectedSort?: string;
  onSearchChange?: (val: string) => void;
  onCategoryChange?: (category: EventCategory | 'ALL') => void;
  onCityChange?: (city: string) => void;
  onWhenChange?: (when: string) => void;
  onPriceChange?: (price: string) => void;
  onSortChange?: (sort: string) => void;
}

const CATEGORY_ITEMS: { label: string; value: EventCategory | 'ALL' }[] = [
  { label: 'ALL', value: 'ALL' },
  { label: 'MUSIC', value: 'MUSIC' },
  { label: 'SPORTS', value: 'SPORTS' },
  { label: 'FOOD & CULTURE', value: 'COMMUNITY' },
  { label: 'TECH', value: 'TECHNOLOGY' },
  { label: 'ARTS', value: 'ARTS' },
  { label: 'COMEDY', value: 'ENTERTAINMENT' },
];

/**
 * Filter toolbar strictly matching the Rally discovery aesthetic.
 * Renders full-width pill search, horizontal category pills, and 4 dropdown selectors.
 *
 * @param {EventFiltersProps} props Filter properties and callbacks
 * @returns {React.ReactElement} Discovery filter toolbar
 */
export function EventFilters({
  searchInputValue: propSearch,
  selectedCategory: propCategory,
  selectedCity: propCity,
  selectedWhen: propWhen = 'Any date',
  selectedPrice: propPrice = 'Any price',
  selectedSort: propSort = 'Soonest',
  onSearchChange: propOnSearchChange,
  onCategoryChange: propOnCategoryChange,
  onCityChange: propOnCityChange,
  onWhenChange: propOnWhenChange,
  onPriceChange: propOnPriceChange,
  onSortChange: propOnSortChange,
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

        <div className="discovery-filter-item">
          <label htmlFor="filter-price">PRICE</label>
          <select
            id="filter-price"
            value={propPrice}
            onChange={(e) => propOnPriceChange?.(e.target.value)}
            className="discovery-select"
          >
            <option value="Any price">Any price</option>
            <option value="Free">Free</option>
            <option value="Under ETB 1,000">Under ETB 1,000</option>
            <option value="ETB 1,000+">ETB 1,000+</option>
          </select>
        </div>

        <div className="discovery-filter-item">
          <label htmlFor="filter-sort">SORT</label>
          <select
            id="filter-sort"
            value={propSort}
            onChange={(e) => propOnSortChange?.(e.target.value)}
            className="discovery-select"
          >
            <option value="Soonest">Soonest</option>
            <option value="Price: Low to High">Price: Low to High</option>
            <option value="Price: High to Low">Price: High to Low</option>
          </select>
        </div>
      </div>
    </div>
  );
}
