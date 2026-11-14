'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setSessionExpired, setRedirectAfterLogin } from '@/store/slices/authSlice';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/constants/routes';
import { AlertCircle, LogIn } from 'lucide-react';

/**
 * Modal dialog presented when token re-authentication fails mid-session.
 * Prompts the user to re-authenticate while preserving their current route context.
 *
 * @returns {React.ReactElement} Dialog component
 */
export function SessionExpiredDialog(): React.ReactElement {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const sessionExpired = useAppSelector((state) => state.auth.sessionExpired);

  /**
   * Captures the active browser path and navigates to the login screen.
   */
  const handleSignIn = () => {
    let currentPath = '/';
    if (typeof window !== 'undefined') {
      currentPath = `${window.location.pathname}${window.location.search}`;
    }

    dispatch(setRedirectAfterLogin(currentPath));
    dispatch(setSessionExpired(false));

    const targetUrl = `${ROUTES.LOGIN}?next=${encodeURIComponent(currentPath)}`;
    router.replace(targetUrl);
  };

  return (
    <Dialog open={sessionExpired} onOpenChange={(open) => !open && dispatch(setSessionExpired(false))}>
      <DialogContent className="max-w-md">
        <DialogHeader className="items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-2 border border-amber-500/20">
            <AlertCircle size={24} />
          </div>
          <span className="font-mono text-xs uppercase tracking-wider text-amber-400">
            Session Expired
          </span>
          <DialogTitle className="text-xl font-display uppercase tracking-tight text-[var(--fg)]">
            Please Sign In Again
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--muted)] mt-1">
            Your authenticated session has lapsed for security. Please sign in to resume your activity without losing progress.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-4 sm:justify-center">
          <Button
            type="button"
            variant="default"
            onClick={handleSignIn}
            className="w-full font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn size={14} />
            <span>Sign In to Continue</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
