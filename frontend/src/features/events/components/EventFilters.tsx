'use client';

import React from 'react';
import { Search } from 'lucide-react';
import type { EventCategory } from '@/types/common';
import { useEventFilters } from '../hooks/useEventFilters';

export interface EventFiltersProps {
  searchInputValue?: string;
  selectedCategory?: string;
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

const CATEGORY_ITEMS: { label: string; value: string }[] = [
  { label: 'ALL', value: 'ALL' },
  { label: 'MUSIC', value: 'MUSIC' },
  { label: 'SPORTS', value: 'SPORTS' },
  { label: 'FOOD & CULTURE', value: 'FOOD & CULTURE' },
  { label: 'TECH', value: 'TECH' },
  { label: 'ARTS', value: 'ARTS' },
  { label: 'COMEDY', value: 'COMEDY' },
];

/**
 * Filter toolbar strictly matching the Rally discovery aesthetic and screenshot.
 * Renders full-width pill search, 7 category pills, and 4 dropdown selectors (CITY, WHEN, PRICE, SORT).
 *
 * @param {EventFiltersProps} props Filter properties and callbacks
 * @returns {React.ReactElement} Discovery filter toolbar
 */
export function EventFilters({
  searchInputValue: propSearch,
  selectedCategory: propCategory,
  selectedCity: propCity,
  selectedWhen: propWhen,
  selectedPrice: propPrice,
  selectedSort: propSort,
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
  const selectedWhen = propWhen !== undefined ? propWhen : hookFilters.filters.when || 'Any date';
  const selectedPrice = propPrice !== undefined ? propPrice : hookFilters.filters.price || 'Any price';
  const selectedSort = propSort !== undefined ? propSort : hookFilters.filters.sort || 'Soonest';

  const handleSearchChange = propOnSearchChange || hookFilters.setSearch;
  const handleCategoryChange = (val: string) => {
    if (propOnCategoryChange) {
      propOnCategoryChange(val as EventCategory | 'ALL');
    } else {
      hookFilters.setCategory(val as EventCategory | 'ALL');
    }
  };

  const handleCityChange = (city: string) => {
    if (propOnCityChange) {
      propOnCityChange(city);
    } else {
      hookFilters.setCity(city === 'All cities' ? undefined : city);
    }
  };

  const handleWhenChange = (when: string) => {
    if (propOnWhenChange) {
      propOnWhenChange(when);
    } else {
      hookFilters.setWhen(when === 'Any date' ? undefined : when);
    }
  };

  const handlePriceChange = (price: string) => {
    if (propOnPriceChange) {
      propOnPriceChange(price);
    } else {
      hookFilters.setPrice(price === 'Any price' ? undefined : price);
    }
  };

  const handleSortChange = (sort: string) => {
    if (propOnSortChange) {
      propOnSortChange(sort);
    } else {
      hookFilters.setSort(sort === 'Soonest' ? undefined : sort);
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
              ? !selectedCategory || selectedCategory === 'ALL'
              : selectedCategory?.toUpperCase() === cat.value ||
                (cat.value === 'TECH' && selectedCategory?.toUpperCase() === 'TECHNOLOGY') ||
                (cat.value === 'FOOD & CULTURE' && selectedCategory?.toUpperCase() === 'COMMUNITY') ||
                (cat.value === 'COMEDY' && selectedCategory?.toUpperCase() === 'ENTERTAINMENT');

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

      {/* Secondary Filter Dropdowns (4 columns: CITY, WHEN, PRICE, SORT) */}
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
            value={selectedWhen}
            onChange={(e) => handleWhenChange(e.target.value)}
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
            value={selectedPrice}
            onChange={(e) => handlePriceChange(e.target.value)}
            className="discovery-select"
          >
            <option value="Any price">Any price</option>
            <option value="Free">Free</option>
            <option value="Under ETB 1,000">Under ETB 1,000</option>
            <option value="ETB 1,000+">ETB 1,000+</option>
          </select>
        </div>
      </div>
    </div>
  );
}
