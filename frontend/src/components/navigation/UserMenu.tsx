'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useSession, useLogoutMutation } from '@/features/auth';
import { getUserMenuLinks } from './nav-config';
import { ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils/cn';
import { ChevronDown, LogOut } from 'lucide-react';
import type { UserRole } from '@/types/common';

export interface UserMenuProps {
  className?: string;
  align?: 'start' | 'center' | 'end';
  compact?: boolean;
}

/**
 * Formats user role for display badge.
 *
 * @param {UserRole | null} role Active user role
 * @returns {string} Human-readable role badge string
 */
function formatRoleBadge(role: UserRole | null): string {
  switch (role) {
    case 'ADMIN':
      return 'SUPER ADMIN';
    case 'ORGANIZER':
      return 'ORGANIZER';
    case 'USER':
    default:
      return 'ATTENDEE';
  }
}

/**
 * Generates two-letter initials from full name or email username.
 *
 * @param {string | null} name User display name
 * @param {string | null} email User email address
 * @returns {string} Uppercase two-letter initials
 */
function getInitials(name: string | null, email: string | null): string {
  if (name && name.trim().length > 0) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  if (email && email.trim().length > 0) {
    return email.slice(0, 2).toUpperCase();
  }
  return 'US';
}

/**
 * Role-aware user profile dropdown menu rendering contextual destination links,
 * account metadata summary, and session termination controls.
 *
 * @param {UserMenuProps} props Component properties
 * @returns {React.ReactElement | null} Dropdown user menu or null if unauthenticated
 */
export function UserMenu({ className, align = 'end', compact = false }: UserMenuProps): React.ReactElement | null {
  const router = useRouter();
  const { user, role, isAuthenticated, isLoading } = useSession();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  if (isLoading || !isAuthenticated || !user) {
    return null;
  }

  const initials = getInitials(user.name, user.email);
  const displayName = user.name || (user.email ? user.email.split('@')[0] : 'User');
  const roleBadgeText = formatRoleBadge(role);
  const menuLinks = getUserMenuLinks(role);

  /**
   * Dispatches logout mutation and clears active session context.
   */
  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Local cache and session state are purged by the mutation lifecycle
    } finally {
      router.push(ROUTES.HOME);
      router.refresh();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            compact
              ? 'attendee-avatar-btn'
              : 'flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--fg)] transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
            className
          )}
          aria-label="Open user navigation menu"
        >
          {compact ? (
            initials
          ) : (
            <>
              <div className="w-6 h-6 rounded-full bg-[var(--fg)] text-[var(--bg)] font-bold text-xs flex items-center justify-center font-mono select-none">
                {initials}
              </div>
              <span className="text-xs font-mono font-medium max-w-[120px] truncate hidden sm:inline text-[var(--fg)]">
                {displayName}
              </span>
              <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align={align} className="w-64 p-2">
        {/* User profile brief header */}
        <div className="px-2.5 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-bold text-sm text-[var(--fg)] truncate">
              {displayName}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[0.62rem] font-mono font-bold uppercase tracking-wider bg-[var(--bg)] border border-[var(--line)] text-[var(--muted)]">
              {roleBadgeText}
            </span>
          </div>
          {user.email && (
            <span className="text-xs font-mono text-[var(--muted)] truncate">
              {user.email}
            </span>
          )}
        </div>

        <DropdownMenuSeparator />

        {/* Dynamic role-based links */}
        <DropdownMenuGroup>
          {menuLinks.map((item) => {
            const Icon = item.icon;
            return (
              <React.Fragment key={item.id}>
                {item.dividerBefore && <DropdownMenuSeparator />}
                <DropdownMenuItem asChild>
                  <Link
                    href={item.href}
                    className="flex items-center gap-2.5 w-full cursor-pointer font-mono text-xs uppercase tracking-wider"
                  >
                    <Icon className="h-4 w-4 text-[var(--muted)] shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </DropdownMenuItem>
              </React.Fragment>
            );
          })}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        {/* Logout action */}
        <DropdownMenuItem
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="text-rose-400 focus:text-rose-300 focus:bg-rose-500/10 cursor-pointer flex items-center gap-2.5 font-mono text-xs uppercase tracking-wider"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{isLoggingOut ? 'Logging out...' : 'Log Out'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

