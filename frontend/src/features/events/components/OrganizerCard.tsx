import React from 'react';
import { UserCheck, ShieldCheck } from 'lucide-react';
import type { EventOrganizer } from '../types/event.types';

export interface OrganizerCardProps {
  organizer?: EventOrganizer;
}

/**
 * Public profile projection card highlighting the host organizer's name,
 * optional handle, and direct platform settlement guarantee.
 *
 * @param {OrganizerCardProps} props Component properties containing organizer projection
 * @returns {React.ReactElement} Host information card
 */
export function OrganizerCard({ organizer }: OrganizerCardProps): React.ReactElement {
  const organizerName = organizer?.name || 'Verified Organizer';
  const organizerUsername = organizer?.username ? `@${organizer.username}` : null;

  return (
    <div className="pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono text-[var(--muted)]">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-7 h-7 rounded-full bg-[var(--band)] border border-[var(--line)] flex items-center justify-center flex-shrink-0 text-sky-400">
          <UserCheck size={14} />
        </div>
        <div className="min-w-0">
          <span className="text-[var(--fg)] font-bold truncate block">
            Hosted by {organizerName}
          </span>
          {organizerUsername && (
            <span className="text-[10px] text-[var(--muted)] lowercase truncate block">
              {organizerUsername}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 self-start sm:self-auto bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
        <ShieldCheck size={13} />
        <span>Direct Settlement on Rally</span>
      </div>
    </div>
  );
}

