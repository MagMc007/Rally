'use client';

import React, { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { SearchInput } from '@/components/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { baseApi } from '@/lib/api/baseApi';
import { ROUTES } from '@/lib/constants/routes';
import { buildQueryParams } from '@/lib/utils/url';
import { useAppDispatch } from '@/store/hooks';
import type { UserRole } from '@/types/common';
import { useSession } from '@/features/auth';
import { useAdminListUsersQuery, useChangeUserRoleMutation } from '@/features/users';
import type { AdminUserListItem } from '@/features/users';
import { AdminPageShell } from './AdminPageShell';
import { AdminStateBoundary } from './AdminStateBoundary';
import { UsersTable } from './UsersTable';
import { RoleChangeDialog } from './RoleChangeDialog';
import {
  parseAdminUserFilters,
  serializeAdminUserFilters,
  withFilterChange,
} from '../utils/adminFilters';
import type { AdminUserFilters } from '../types/admin.types';

const ROLE_OPTIONS: Array<{ value: UserRole | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All roles' },
  { value: 'USER', label: 'Attendees' },
  { value: 'ORGANIZER', label: 'Organizers' },
  { value: 'ADMIN', label: 'Administrators' },
];

/**
 * Administrative user directory with URL-backed search, role filtering and
 * paginated role changes guarded by a confirmation dialog.
 *
 * @returns {React.ReactElement} User management view
 */
export function AdminUsersView(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const { user: currentUser } = useSession();

  const filters = useMemo(
    () => parseAdminUserFilters(searchParams.toString()),
    [searchParams]
  );
  const { data, isLoading, error, refetch } = useAdminListUsersQuery(filters);
  const [changeRole, { isLoading: isChanging }] = useChangeUserRoleMutation();
  const [target, setTarget] = useState<AdminUserListItem | null>(null);
  const [mutationError, setMutationError] = useState<unknown>(null);

  const updateFilters = (changes: Partial<AdminUserFilters>) => {
    const next = withFilterChange(filters, changes);
    const query = buildQueryParams(serializeAdminUserFilters(next));
    router.replace(`${ROUTES.ADMIN.USERS}${query}`, { scroll: false });
  };

  const handleChangeRole = async (role: UserRole) => {
    if (!target) {
      return;
    }

    try {
      await changeRole({ id: target.id, role }).unwrap();
      toast.success(`Role updated to ${role.toLowerCase()}.`);
      if (currentUser?.id === target.id) {
        dispatch(baseApi.util.invalidateTags(['Me']));
      }
      setMutationError(null);
      setTarget(null);
    } catch (mutationFailure) {
      setMutationError(mutationFailure);
    }
  };

  const closeDialog = () => {
    setTarget(null);
    setMutationError(null);
  };

  return (
    <AdminPageShell
      title="User Management"
      kicker="Identity & Access Management"
      description="Review registered accounts and assign access roles. Changes take effect on the user's next request."
    >
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <SearchInput
          value={filters.search ?? ''}
          onChange={(value) => updateFilters({ search: value.trim() || undefined })}
          placeholder="Search by name or username..."
          aria-label="Search users"
          className="sm:max-w-sm"
        />
        <Select
          value={filters.role ?? 'ALL'}
          onValueChange={(value) =>
            updateFilters({ role: value === 'ALL' ? undefined : (value as UserRole) })
          }
        >
          <SelectTrigger className="sm:w-52" aria-label="Filter by role">
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            {ROLE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AdminStateBoundary
        isLoading={isLoading}
        hasData={Boolean(data?.items.length)}
        error={error}
        onRetry={() => {
          void refetch();
        }}
        emptyTitle="No users found"
        emptyDescription="Try a different search term or role filter."
      >
        <UsersTable
          users={data?.items ?? []}
          meta={data?.meta}
          onPageChange={(page) => updateFilters({ page })}
          onChangeRole={setTarget}
        />
      </AdminStateBoundary>

      {target ? (
        <RoleChangeDialog
          user={target}
          isOpen
          onClose={closeDialog}
          onConfirm={(role) => {
            void handleChangeRole(role);
          }}
          isLoading={isChanging}
          error={mutationError}
        />
      ) : null}
    </AdminPageShell>
  );
}
