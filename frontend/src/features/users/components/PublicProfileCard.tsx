'use client';

import React from 'react';
import { UserCheck, ShieldCheck, Calendar, AlertCircle } from 'lucide-react';
import { useGetPublicProfileQuery } from '../api/usersApi';
import type { PublicUserProfile } from '../types/user.types';
import { RoleBadge } from './RoleBadge';

export interface PublicProfileCardProps {
  userId?: string;
  profile?: PublicUserProfile;
  className?: string;
}

/**
 * Public profile projection card displaying verified identity attributes.
 * Strictly omits private credentials and contact details (email, phone).
 *
 * @param {PublicProfileCardProps} props Target user identifier or preloaded profile
 * @returns {React.ReactElement} Public user identity presentation card
 */
export function PublicProfileCard({
  userId,
  profile: directProfile,
  className = '',
}: PublicProfileCardProps): React.ReactElement {
  const {
    data: fetchedProfile,
    isLoading,
    isError,
  } = useGetPublicProfileQuery(userId!, {
    skip: !userId || !!directProfile,
  });

  const profile = directProfile || fetchedProfile;

  if (isLoading) {
    return (
      <div className={`p-4 rounded-2xl bg-[var(--surface)] border border-[var(--line)] animate-pulse ${className}`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--band)]" />
          <div className="space-y-1.5 flex-1">
            <div className="h-4 w-32 bg-[var(--band)] rounded" />
            <div className="h-3 w-20 bg-[var(--band)] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className={`p-4 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex items-center gap-2 text-xs text-[var(--muted)] ${className}`}>
        <AlertCircle size={16} />
        <span>User profile unavailable</span>
      </div>
    );
  }

  const isOrganizer = profile.role === 'ORGANIZER' || profile.role === 'ADMIN';

  return (
    <div className={`p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-full bg-[var(--band)] border border-[var(--line)] flex items-center justify-center flex-shrink-0 text-sky-400">
          <UserCheck size={20} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm text-[var(--fg)] truncate">
              {profile.name}
            </span>
            <RoleBadge role={profile.role} size="sm" />
          </div>
          {profile.username && (
            <span className="text-xs text-[var(--muted)] font-mono lowercase block truncate mt-0.5">
              @{profile.username}
            </span>
          )}
          {profile.createdAt && (
            <div className="flex items-center gap-1 text-[11px] text-[var(--muted)] font-mono mt-1">
              <Calendar size={11} />
              <span>
                Joined{' '}
                {new Date(profile.createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                })}
              </span>
            </div>
          )}
        </div>
      </div>

      {isOrganizer && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full self-start sm:self-auto flex-shrink-0">
          <ShieldCheck size={14} />
          <span>Verified Organizer</span>
        </div>
      )}
    </div>
  );
}

