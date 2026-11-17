'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building, Phone, FileText, ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/api/errors';
import { useApplyOrganizerMutation } from '../api/organizerApi';
import {
  applicationSchema,
  type OrganizerApplicationFormData,
} from '../schemas/applicationSchema';

export interface ApplicationFormProps {
  initialData?: Partial<OrganizerApplicationFormData>;
  isReapply?: boolean;
  onSuccess?: () => void;
}

/**
 * Organizer onboarding verification application form.
 * Captures promoter business credentials, contact phone, experience overview,
 * and secure supporting document link per compliance policies.
 *
 * @param {ApplicationFormProps} props Initial values and submission handlers
 * @returns {React.ReactElement} Application submission interface
 */
export function ApplicationForm({
  initialData,
  isReapply = false,
  onSuccess,
}: ApplicationFormProps): React.ReactElement {
  const [applyOrganizer, { isLoading }] = useApplyOrganizerMutation();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OrganizerApplicationFormData>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      businessName: initialData?.businessName || '',
      phone: initialData?.phone || '',
      description: initialData?.description || '',
      documentUrl: initialData?.documentUrl || '',
    },
  });

  /**
   * Submits organizer verification details to the backend.
   *
   * @param {OrganizerApplicationFormData} values Form values
   */
  const onSubmit = async (values: OrganizerApplicationFormData) => {
    try {
      await applyOrganizer({
        businessName: values.businessName.trim(),
        phone: values.phone?.trim() || null,
        description: values.description?.trim() || null,
        documentUrl: values.documentUrl?.trim() || null,
      }).unwrap();

      toast.success(
        isReapply
          ? 'Application re-submitted successfully for review'
          : 'Organizer application submitted successfully'
      );

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: unknown) {
      if (isApiError(err)) {
        if (err.status === 409 || err.code === 'CONFLICT') {
          setError('businessName', {
            type: 'manual',
            message: err.message || 'An application is already active or pending review.',
          });
          toast.error(err.message || 'Application conflict');
          return;
        }
        toast.error(err.message || 'Failed to submit application');
      } else {
        toast.error('An unexpected error occurred while submitting your application');
      }
    }
  };

  return (
    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-10 shadow-lg space-y-6">
      <div>
        <h3 className="text-xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
          {isReapply ? 'Update & Re-submit Credentials' : 'Submit Organizer Credentials'}
        </h3>
        <p className="text-xs text-[var(--muted)] mt-1">
          Provide your business registration to enable ticket publishing and bank payouts.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Business / Organizer Name */}
        <div>
          <label
            htmlFor="org-name"
            className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5"
          >
            Organization / Promoter Name *
          </label>
          <div className="relative">
            <Building
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              id="org-name"
              type="text"
              {...register('businessName')}
              placeholder="e.g. Habesha Live Promotions / Addis Soundworks"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>
          {errors.businessName && (
            <p className="mt-1 text-xs text-rose-400 font-mono">{errors.businessName.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Contact Phone */}
          <div>
            <label
              htmlFor="org-phone"
              className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5"
            >
              Contact Phone Number
            </label>
            <div className="relative">
              <Phone
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                id="org-phone"
                type="text"
                {...register('phone')}
                placeholder="+251 91 142 8890"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>
            {errors.phone && (
              <p className="mt-1 text-xs text-rose-400 font-mono">{errors.phone.message}</p>
            )}
          </div>

          {/* Supporting Document URL */}
          <div>
            <label
              htmlFor="org-document-url"
              className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5"
            >
              Trade License / Document Link (HTTPS)
            </label>
            <div className="relative">
              <FileText
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                id="org-document-url"
                type="url"
                {...register('documentUrl')}
                placeholder="https://example.com/license.pdf"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>
            {errors.documentUrl && (
              <p className="mt-1 text-xs text-rose-400 font-mono">{errors.documentUrl.message}</p>
            )}
          </div>
        </div>

        {/* Experience Overview */}
        <div>
          <label
            htmlFor="org-description"
            className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5"
          >
            Past Experience & Event Portfolio
          </label>
          <textarea
            id="org-description"
            rows={3}
            {...register('description')}
            placeholder="Mention past shows, venue relationships, expected ticket volumes..."
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--fg)]"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-rose-400 font-mono">{errors.description.message}</p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isLoading}
            className="py-3 px-6 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            <span>{isReapply ? 'Re-submit for Verification' : 'Submit for Verification'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </form>
    </div>
  );
}

