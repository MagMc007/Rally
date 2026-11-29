'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { SearchInput } from '@/components/shared';
import type { AuditFilters as AuditFilterValues } from '../types/admin.types';

/**
 * Props accepted by the audit trail filter bar.
 */
export interface AuditFilterBarProps {
  filters: AuditFilterValues;
  onChange: (changes: Partial<AuditFilterValues>) => void;
}

/**
 * Renders URL-backed audit filters. Values are normalized by the page parser
 * before they reach the API.
 *
 * @param {AuditFilterBarProps} props Current filters and change handler
 * @returns {React.ReactElement} Audit filter controls
 */
export function AuditFilterBar({ filters, onChange }: AuditFilterBarProps): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
      <Field label="Action">
        <SearchInput
          value={filters.action ?? ''}
          onChange={(value) => onChange({ action: value.trim() || undefined })}
          placeholder="Search action..."
          debounceMs={300}
          aria-label="Filter by action"
        />
      </Field>
      <Field label="Entity type">
        <Input
          value={filters.entityType ?? ''}
          onChange={(event) => onChange({ entityType: event.target.value.trim() || undefined })}
          placeholder="EVENT, USER..."
          aria-label="Filter by entity type"
        />
      </Field>
      <Field label="Actor user ID">
        <Input
          value={filters.userId ?? ''}
          onChange={(event) => onChange({ userId: event.target.value.trim() || undefined })}
          placeholder="UUID"
          aria-label="Filter by actor user ID"
        />
      </Field>
      <Field label="Entity ID">
        <Input
          value={filters.entityId ?? ''}
          onChange={(event) => onChange({ entityId: event.target.value.trim() || undefined })}
          placeholder="UUID"
          aria-label="Filter by entity ID"
        />
      </Field>
      <Field label="From">
        <Input
          type="date"
          value={filters.from?.slice(0, 10) ?? ''}
          onChange={(event) =>
            onChange({
              from: event.target.value ? `${event.target.value}T00:00:00.000Z` : undefined,
            })
          }
          aria-label="Filter from date"
        />
      </Field>
      <Field label="To">
        <Input
          type="date"
          value={filters.to?.slice(0, 10) ?? ''}
          onChange={(event) =>
            onChange({
              to: event.target.value ? `${event.target.value}T23:59:59.999Z` : undefined,
            })
          }
          aria-label="Filter to date"
        />
      </Field>
    </div>
  );
}

/**
 * Wraps a filter control with a consistent label.
 *
 * @param {{ label: string; children: React.ReactNode }} props Label and control
 * @returns {React.ReactElement} Labelled field
 */
function Field({ label, children }: { label: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div className="space-y-2">
      <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      {children}
    </div>
  );
}
