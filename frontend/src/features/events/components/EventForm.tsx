'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Image as ImageIcon, AlertTriangle, Lock } from 'lucide-react';
import { toZonedDate } from '@/lib/utils/date';
import {
  createEventSchema,
  EVENT_CATEGORIES,
  type CreateEventFormValues,
} from '../schemas/eventSchema';
import { useCreateEventMutation, useUpdateEventMutation } from '../api/eventsApi';
import type { EventDetail } from '../types/event.types';
import type { ApiError } from '@/types/api';

export interface EventFormProps {
  initialData?: EventDetail;
  mode?: 'create' | 'edit';
  onSuccess?: (event: EventDetail) => void;
  onCancel?: () => void;
}

/**
 * Converts a UTC ISO datetime string to an HTML datetime-local input string in the local timezone.
 *
 * @param {string | null | undefined} isoString ISO timestamp
 * @returns {string} Formatted yyyy-MM-ddTHH:mm string
 */
function toDateTimeLocalValue(isoString?: string | null): string {
  if (!isoString) return '';
  try {
    const zoned = toZonedDate(isoString);
    return format(zoned, "yyyy-MM-dd'T'HH:mm");
  } catch {
    return '';
  }
}

/**
 * Event creation and modification form strictly matching the Rally design system.
 * Features live banner preview, Africa/Addis_Ababa timezone handling, granular
 * venue and municipality fields, and lifecycle edit constraint enforcement.
 *
 * @param {EventFormProps} props Form properties
 * @returns {React.ReactElement} Event management form
 */
export function EventForm({
  initialData,
  mode = 'create',
  onSuccess,
  onCancel,
}: EventFormProps): React.ReactElement {
  const isCompleted = initialData?.status === 'COMPLETED';
  const isPublished = initialData?.status === 'PUBLISHED';

  const [createEvent, { isLoading: isCreating }] = useCreateEventMutation();
  const [updateEvent, { isLoading: isUpdating }] = useUpdateEventMutation();
  const isSubmitting = isCreating || isUpdating;

  const [imageError, setImageError] = useState(false);

  // Initialize form values
  const defaultValues: Partial<CreateEventFormValues> = {
    title: initialData?.title || '',
    category: initialData?.category || 'MUSIC',
    description: initialData?.description || '',
    bannerUrl: initialData?.bannerUrl || '',
    venue: initialData?.venue || '',
    city: initialData?.city || 'Addis Ababa',
    policies: initialData?.policies || '',
    latitude: initialData?.latitude ? Number(initialData.latitude) : null,
    longitude: initialData?.longitude ? Number(initialData.longitude) : null,
    startAt: toDateTimeLocalValue(initialData?.startAt),
    endAt: toDateTimeLocalValue(initialData?.endAt),
  };

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventSchema),
    defaultValues,
  });

  const bannerUrlValue = watch('bannerUrl');

  const onSubmit = async (values: CreateEventFormValues) => {
    if (isCompleted) {
      toast.error('Completed events cannot be modified.');
      return;
    }

    try {
      // Convert local datetime-local strings to standard UTC ISO
      const payload = {
        ...values,
        startAt: new Date(values.startAt).toISOString(),
        endAt: new Date(values.endAt).toISOString(),
      };

      if (mode === 'create') {
        const created = await createEvent(payload).unwrap();
        toast.success('Event draft created successfully!');
        onSuccess?.(created);
      } else if (initialData?.id) {
        const updated = await updateEvent({
          id: initialData.id,
          data: payload,
        }).unwrap();
        toast.success('Event updated successfully!');
        onSuccess?.(updated);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.details) {
        // Map field-level backend validation errors
        Object.entries(apiErr.details).forEach(([field, msg]) => {
          setError(field as keyof CreateEventFormValues, {
            type: 'server',
            message: Array.isArray(msg) ? msg.join(', ') : String(msg),
          });
        });
      }
      toast.error(apiErr.message || 'Failed to save event. Please check required fields.');
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-8 bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-10 shadow-lg"
    >
      {/* Lifecycle Advisory Banners */}
      {isCompleted && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center gap-3">
          <Lock size={18} className="shrink-0" />
          <div className="text-xs font-mono">
            <strong>Event Completed:</strong> This event is archived and cannot be edited.
          </div>
        </div>
      )}

      {isPublished && !isCompleted && (
        <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center gap-3">
          <AlertTriangle size={18} className="shrink-0" />
          <div className="text-xs font-mono">
            <strong>Published Event:</strong> Any modifications to event date or venue will be
            logged in audit records.
          </div>
        </div>
      )}

      {/* Section 1: Basic Information */}
      <div className="space-y-5">
        <div className="border-b border-[var(--line)] pb-3">
          <span className="font-mono text-xs uppercase tracking-wider text-sky-400 font-bold">
            General Info
          </span>
          <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-0.5">
            Basic Event Details
          </h2>
        </div>

        {/* Title */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
            Event Title *
          </label>
          <input
            type="text"
            disabled={isCompleted || isSubmitting}
            placeholder="e.g. Entoto Acoustic Festival 2026"
            className="w-full px-4 py-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-base font-bold text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
            {...register('title')}
          />
          {errors.title && (
            <p className="mt-1 text-xs font-mono text-rose-400">{errors.title.message}</p>
          )}
        </div>

        {/* Category & Banner URL */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Category *
            </label>
            <select
              disabled={isCompleted || isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('category')}
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.category.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Banner Image URL (HTTPS)
            </label>
            <input
              type="text"
              disabled={isCompleted || isSubmitting}
              placeholder="https://images.unsplash.com/..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('bannerUrl', {
                onChange: () => setImageError(false),
              })}
            />
            {errors.bannerUrl && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.bannerUrl.message}</p>
            )}
          </div>
        </div>

        {/* Live Image Preview Box */}
        {bannerUrlValue && (
          <div className="relative aspect-[21/9] sm:aspect-[16/7] w-full bg-[var(--bg)] border border-[var(--line)] rounded-2xl overflow-hidden shadow-inner">
            {!imageError ? (
              <img
                src={bannerUrlValue}
                alt="Banner preview"
                className="w-full h-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center gap-2 text-xs font-mono text-[var(--muted)]">
                <ImageIcon size={16} />
                <span>Unable to load banner preview from specified URL</span>
              </div>
            )}
          </div>
        )}

        {/* Description */}
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
            Event Description
          </label>
          <textarea
            rows={4}
            disabled={isCompleted || isSubmitting}
            placeholder="Share the line-up, venue atmosphere, VIP perks, and what attendees should expect..."
            className="w-full px-4 py-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
            {...register('description')}
          />
          {errors.description && (
            <p className="mt-1 text-xs font-mono text-rose-400">{errors.description.message}</p>
          )}
        </div>
      </div>

      {/* Section 2: Schedule & Venue */}
      <div className="space-y-5 pt-4 border-t border-[var(--line)]">
        <div className="border-b border-[var(--line)] pb-3">
          <span className="font-mono text-xs uppercase tracking-wider text-sky-400 font-bold">
            Schedule & Location
          </span>
          <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-0.5">
            Venue in Ethiopia (Africa/Addis_Ababa)
          </h2>
        </div>

        {/* Start & End Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Start Date & Time *
            </label>
            <input
              type="datetime-local"
              disabled={isCompleted || isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('startAt')}
            />
            {errors.startAt && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.startAt.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
              End Date & Time *
            </label>
            <input
              type="datetime-local"
              disabled={isCompleted || isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('endAt')}
            />
            {errors.endAt && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.endAt.message}</p>
            )}
          </div>
        </div>

        {/* Venue & City */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Venue Name & Address *
            </label>
            <input
              type="text"
              disabled={isCompleted || isSubmitting}
              placeholder="e.g. Millennium Hall, Bole Road"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('venue')}
            />
            {errors.venue && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.venue.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
              City *
            </label>
            <input
              type="text"
              disabled={isCompleted || isSubmitting}
              placeholder="Addis Ababa"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('city')}
            />
            {errors.city && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.city.message}</p>
            )}
          </div>
        </div>

        {/* Optional Coordinates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
              Latitude (Optional, -90 to 90)
            </label>
            <input
              type="number"
              step="any"
              disabled={isCompleted || isSubmitting}
              placeholder="9.0123"
              className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('latitude', {
                setValueAs: (v) =>
                  v === '' || v === null || v === undefined || Number.isNaN(Number(v))
                    ? null
                    : Number(v),
              })}
            />
            {errors.latitude && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.latitude.message}</p>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
              Longitude (Optional, -180 to 180)
            </label>
            <input
              type="number"
              step="any"
              disabled={isCompleted || isSubmitting}
              placeholder="38.7567"
              className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('longitude', {
                setValueAs: (v) =>
                  v === '' || v === null || v === undefined || Number.isNaN(Number(v))
                    ? null
                    : Number(v),
              })}
            />
            {errors.longitude && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.longitude.message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Admission Policies */}
      <div className="space-y-4 pt-4 border-t border-[var(--line)]">
        <div className="border-b border-[var(--line)] pb-3">
          <span className="font-mono text-xs uppercase tracking-wider text-sky-400 font-bold">
            Guidelines
          </span>
          <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-0.5">
            Admission & Entry Policies
          </h2>
        </div>

        <div>
          <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
            Event Policies (Optional)
          </label>
          <textarea
            rows={3}
            disabled={isCompleted || isSubmitting}
            placeholder="e.g. Present cryptographically signed QR code at the gate. No outside drinks permitted."
            className="w-full px-4 py-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
            {...register('policies')}
          />
          {errors.policies && (
            <p className="mt-1 text-xs font-mono text-rose-400">{errors.policies.message}</p>
          )}
        </div>
      </div>

      {/* Form Action Controls */}
      <div className="pt-6 border-t border-[var(--line)] flex items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full border border-[var(--line)] bg-[var(--bg)] font-mono text-xs uppercase text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] transition-all"
          >
            Cancel
          </button>
        )}

        <button
          type="submit"
          disabled={isCompleted || isSubmitting}
          className="px-6 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all shadow-lg disabled:opacity-50"
        >
          {isSubmitting
            ? 'Saving Event...'
            : mode === 'create'
            ? 'Create Event Draft'
            : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
