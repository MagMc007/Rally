'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { RoleBadge } from '@/features/users';
import { formatDate } from '@/lib/utils/date';
import type { AuditLogEntry } from '../types/admin.types';

/**
 * Props accepted by the audit log detail drawer.
 */
export interface AuditLogDetailDrawerProps {
  log: AuditLogEntry | null;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Shows one audit entry in a side drawer. Before/after metadata is rendered as
 * formatted text, never as HTML.
 *
 * @param {AuditLogDetailDrawerProps} props Selected log and drawer state
 * @returns {React.ReactElement} Audit detail drawer
 */
export function AuditLogDetailDrawer({
  log,
  isOpen,
  onClose,
}: AuditLogDetailDrawerProps): React.ReactElement {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="top-0 right-0 left-auto h-full max-h-none w-full max-w-xl translate-x-0 translate-y-0 rounded-none border-y-0 border-r-0 p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle>Audit entry</DialogTitle>
          <DialogDescription>
            Immutable record of an administrative or platform action.
          </DialogDescription>
        </DialogHeader>

        {log && (
          <div className="space-y-6 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Detail label="Action" value={log.action} />
              <Detail label="Entity type" value={log.entityType} />
              <Detail label="Entity ID" value={log.entityId} />
              <Detail
                label="Timestamp"
                value={formatDate(log.createdAt, 'MMM d, yyyy HH:mm:ss')}
              />
              <Detail label="IP address" value={log.ipAddress ?? 'Not recorded'} />
              <Detail
                label="Actor"
                value={log.user ? `${log.user.name} (${log.user.role})` : 'System'}
              />
            </div>

            {log.user && <RoleBadge role={log.user.role} size="sm" />}

            <div className="space-y-2">
              <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
                Metadata
              </span>
              <pre className="max-h-80 overflow-auto rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 font-mono text-xs text-[var(--fg)] whitespace-pre-wrap break-words">
                {log.metadata ? JSON.stringify(log.metadata, null, 2) : 'No metadata recorded.'}
              </pre>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Renders a labelled audit detail as plain text.
 *
 * @param {{ label: string; value: string }} props Detail label and value
 * @returns {React.ReactElement} Labelled detail row
 */
function Detail({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div className="space-y-1">
      <span className="block font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]">
        {label}
      </span>
      <span className="block text-sm text-[var(--fg)] break-words">{value}</span>
    </div>
  );
}
