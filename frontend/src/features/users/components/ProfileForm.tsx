'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  User,
  AtSign,
  Mail,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ROUTES } from '@/lib/constants/routes';
import { isApiError } from '@/lib/api/errors';
import { useGetProfileQuery, useUpdateProfileMutation } from '../api/usersApi';
import { profileSchema, type ProfileFormData } from '../schemas/profileSchema';
import { RoleBadge } from './RoleBadge';

/**
 * Account profile settings form view.
 * Enables authenticated users to update their full name and unique username handle,
 * renders email as read-only, handles duplicate username conflict errors inline,
 * and highlights the organizer onboarding invitation for attendees.
 *
 * @returns {React.ReactElement} Profile settings interface
 */
export function ProfileForm(): React.ReactElement {
  const { data: profile, isLoading, isError, refetch } = useGetProfileQuery();
  const [updateProfile, { isLoading: isUpdating }] = useUpdateProfileMutation();

  const [savedSuccess, setSavedSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      username: '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        name: profile.name || '',
        username: profile.username || '',
      });
    }
  }, [profile, reset]);

  /**
   * Submits modified profile details to the backend.
   * Maps 409 conflict errors to the username field and provides feedback.
   *
   * @param {ProfileFormData} values Validated form inputs
   */
  const onSubmit = async (values: ProfileFormData) => {
    try {
      const trimmedUsername = values.username?.trim();
      await updateProfile({
        name: values.name.trim(),
        username: trimmedUsername ? trimmedUsername.toLowerCase() : null,
      }).unwrap();

      setSavedSuccess(true);
      toast.success('Profile updated successfully');

      const timer = setTimeout(() => {
        setSavedSuccess(false);
      }, 2500);

      return () => clearTimeout(timer);
    } catch (err: unknown) {
      if (isApiError(err)) {
        if (err.status === 409 || err.code === 'CONFLICT') {
          setError('username', {
            type: 'manual',
            message: 'Username is already taken. Please choose another.',
          });
          return;
        }
        toast.error(err.message || 'Failed to update profile');
      } else {
        toast.error('An unexpected error occurred while saving changes');
      }
    }
  };

  if (isLoading) {
    return (
      <div className="wrap py-8 sm:py-12 max-w-4xl">
        <div className="animate-pulse space-y-8">
          <div className="h-10 w-48 bg-[var(--surface)] rounded-xl" />
          <div className="h-32 bg-[var(--surface)] rounded-3xl" />
          <div className="h-64 bg-[var(--surface)] rounded-3xl" />
        </div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="wrap py-8 sm:py-12 max-w-4xl">
        <div className="p-6 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-rose-400 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={20} />
            <h3 className="font-bold font-display uppercase tracking-tight">Unable to load profile</h3>
          </div>
          <p className="text-xs">There was an issue fetching your account details.</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const isAttendee = profile.role === 'USER';

  return (
    <div className="wrap py-8 sm:py-12 max-w-4xl">
      {/* Header */}
      <div className="mb-8 pb-6 border-b border-[var(--line)]">
        <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
          Account & Preferences
        </span>
        <div className="flex flex-wrap items-center justify-between gap-4 mt-1">
          <h1 className="text-3xl sm:text-5xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
            Profile Settings
          </h1>
          <RoleBadge role={profile.role} size="md" />
        </div>
        <p className="text-sm text-[var(--muted)] mt-2">
          Manage your personal details, public identifier handle, and account credentials.
        </p>
      </div>

      <div className="space-y-8">
        {/* Host Event Banner for Attendees */}
        {isAttendee && (
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
            <div>
              <span className="font-mono text-xs font-bold text-sky-400 uppercase tracking-wider">
                Host on Rally
              </span>
              <h3 className="text-xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
                Want to publish your own events?
              </h3>
              <p className="text-xs text-[var(--muted)] mt-1 max-w-xl">
                Apply to become an approved organizer. Sell tickets in Ethiopian Birr, scan codes at the
                door, and receive direct weekly payouts.
              </p>
            </div>
            <Link
              href={ROUTES.ATTENDEE.BECOME_ORGANIZER}
              className="px-5 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all flex items-center justify-center gap-2 flex-shrink-0"
            >
              <span>Apply to Host</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        )}

        {/* Profile Form */}
        <div className="p-6 sm:p-8 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
            <h3 className="text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
              Personal Information
            </h3>
            {savedSuccess && (
              <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono animate-fadeIn">
                <CheckCircle2 size={14} />
                <span>Saved successfully</span>
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Full Name */}
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  />
                  <input
                    id="profile-name"
                    type="text"
                    {...register('name')}
                    placeholder="e.g. Selam Tadesse"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--fg)]"
                  />
                </div>
                {errors.name && (
                  <p className="mt-1 text-xs text-rose-400 font-mono">{errors.name.message}</p>
                )}
              </div>

              {/* Username Handle */}
              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5"
                >
                  Username Handle (@)
                </label>
                <div className="relative">
                  <AtSign
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  />
                  <input
                    id="profile-username"
                    type="text"
                    {...register('username')}
                    placeholder="e.g. selam_t"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono lowercase text-[var(--fg)] focus:outline-none focus:border-[var(--fg)]"
                  />
                </div>
                {errors.username ? (
                  <p className="mt-1 text-xs text-rose-400 font-mono">{errors.username.message}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--muted)] font-mono">
                    3–30 lowercase characters (letters, numbers, underscores)
                  </p>
                )}
              </div>
            </div>

            {/* Email Address (Read-only) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="profile-email"
                  className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)]"
                >
                  Email Address
                </label>
                <span className="text-[11px] font-mono text-[var(--muted)] flex items-center gap-1">
                  <Lock size={11} />
                  <span>Managed by login session</span>
                </span>
              </div>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                />
                <input
                  id="profile-email"
                  type="email"
                  value={profile.email || 'No email attached'}
                  disabled
                  readOnly
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--band)] border border-[var(--line)] text-sm text-[var(--muted)] cursor-not-allowed select-none"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isUpdating || !isDirty}
                className="py-2.5 px-6 rounded-xl bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUpdating && <Loader2 size={14} className="animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>

        {/* Security Summary Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-4">
            <div className="flex items-center gap-2">
              <Lock size={18} className="text-amber-400" />
              <h4 className="text-base font-bold font-display uppercase tracking-tight text-[var(--fg)]">
                Security & Passwords
              </h4>
            </div>
            <p className="text-xs text-[var(--muted)] leading-relaxed">
              Your account is cryptographically secured with salted Argon2 hashing through our authentication backend.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-400" />
              <h4 className="text-base font-bold font-display uppercase tracking-tight text-[var(--fg)]">
                Account Status
              </h4>
            </div>
            <p className="text-xs text-[var(--muted)] leading-relaxed">
              Account active since {new Date(profile.createdAt).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

