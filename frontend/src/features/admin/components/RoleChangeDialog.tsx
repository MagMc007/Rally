'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared';
import { getErrorMessage } from '@/lib/constants/error-codes';
import type { AdminUserListItem } from '@/features/users';
import type { UserRole } from '@/types/common';

/**
 * Props accepted by the role change dialog.
 */
export interface RoleChangeDialogProps {
  user: AdminUserListItem | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (role: UserRole) => void;
  isLoading?: boolean;
  error?: unknown;
}

const ASSIGNABLE_ROLES: UserRole[] = ['USER', 'ORGANIZER', 'ADMIN'];

/**
 * Guides an administrator through selecting and confirming a new user role.
 * The backend remains authoritative for last-admin protection and side effects.
 *
 * @param {RoleChangeDialogProps} props Target user, dialog state and callback
 * @returns {React.ReactElement} Role selection and confirmation dialogs
 */
export function RoleChangeDialog({
  user,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  error,
}: RoleChangeDialogProps): React.ReactElement {
  const [selectedRole, setSelectedRole] = useState<UserRole>(user?.role ?? 'USER');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const closeAll = () => {
    setSelectedRole(user?.role ?? 'USER');
    setIsConfirmOpen(false);
    onClose();
  };

  const handleConfirm = () => {
    onConfirm(selectedRole);
    closeAll();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && closeAll()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Change user role</DialogTitle>
            <DialogDescription>
              Assign a new access level for {user?.name ?? 'this user'}. The change takes effect on
              their next request.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]" htmlFor="role-change-select">
              New role
            </label>
            <Select
              value={selectedRole}
              onValueChange={(value) => setSelectedRole(value as UserRole)}
            >
              <SelectTrigger id="role-change-select">
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNABLE_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role.charAt(0) + role.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error ? (
            <p role="alert" className="text-xs font-mono text-rose-400 leading-relaxed">
              {getErrorMessage(error)}
            </p>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" size="sm" onClick={closeAll} disabled={isLoading}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsConfirmOpen(true)}
              disabled={!user || selectedRole === user.role}
            >
              Review change
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Confirm role change"
        description={`Change ${user?.name ?? 'this user'} from ${user?.role ?? 'USER'} to ${selectedRole}? This alters their access immediately.`}
        confirmLabel="Change role"
        variant="destructive"
        isLoading={isLoading}
      />
    </>
  );
}
