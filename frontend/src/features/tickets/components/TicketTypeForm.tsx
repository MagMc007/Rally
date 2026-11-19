'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Info, Ticket } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  createTicketTypeSchema,
  type CreateTicketTypeFormValues,
} from '../schemas/ticketTypeSchema';
import {
  useCreateTicketTypeMutation,
  useUpdateTicketTypeMutation,
} from '../api/ticketsApi';
import type { TicketTypeTier } from '../types/ticket.types';
import type { ApiError } from '@/types/api';

export interface TicketTypeFormProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  initialData?: TicketTypeTier | null;
  mode?: 'create' | 'edit';
  onSuccess?: (tier: TicketTypeTier) => void;
}

/**
 * Ticket tier creation and modification modal dialog.
 * Enforces price decimal string formatting (0 for free), capacity invariants,
 * and price adjustment notifications for future orders.
 *
 * @param {TicketTypeFormProps} props Modal properties
 * @returns {React.ReactElement} Ticket tier form modal
 */
export function TicketTypeForm({
  isOpen,
  onClose,
  eventId,
  initialData,
  mode = 'create',
  onSuccess,
}: TicketTypeFormProps): React.ReactElement {
  const isEdit = mode === 'edit' && !!initialData;
  const soldCount = initialData?.soldQuantity ?? 0;

  const [createTier, { isLoading: isCreating }] = useCreateTicketTypeMutation();
  const [updateTier, { isLoading: isUpdating }] = useUpdateTicketTypeMutation();
  const isSubmitting = isCreating || isUpdating;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateTicketTypeFormValues>({
    resolver: zodResolver(createTicketTypeSchema),
    defaultValues: {
      name: '',
      description: '',
      price: '0.00',
      quantity: 100,
      purchaseLimit: 4,
    },
  });

  // Reset or pre-fill form when modal opens or initialData changes
  useEffect(() => {
    if (isOpen) {
      if (isEdit && initialData) {
        reset({
          name: initialData.name,
          description: initialData.description || '',
          price: initialData.price || '0.00',
          quantity: initialData.quantity,
          purchaseLimit: initialData.purchaseLimit ?? null,
        });
      } else {
        reset({
          name: '',
          description: '',
          price: '0.00',
          quantity: 100,
          purchaseLimit: 4,
        });
      }
    }
  }, [isOpen, isEdit, initialData, reset]);

  const onSubmit = async (values: CreateTicketTypeFormValues) => {
    // Client-side backstop preventing capacity reduction below sold quantity
    if (isEdit && values.quantity < soldCount) {
      setError('quantity', {
        type: 'manual',
        message: `Capacity cannot be reduced below ${soldCount} (tickets already sold or reserved)`,
      });
      return;
    }

    try {
      if (isEdit && initialData) {
        const updated = await updateTier({
          id: initialData.id,
          eventId,
          data: {
            name: values.name,
            description: values.description || null,
            price: values.price,
            quantity: values.quantity,
            purchaseLimit: values.purchaseLimit ?? null,
          },
        }).unwrap();

        toast.success(`Ticket tier "${values.name}" updated successfully!`);
        onSuccess?.(updated);
        onClose();
      } else {
        const created = await createTier({
          eventId,
          data: {
            name: values.name,
            description: values.description || null,
            price: values.price,
            quantity: values.quantity,
            purchaseLimit: values.purchaseLimit ?? null,
          },
        }).unwrap();

        toast.success(`Ticket tier "${values.name}" created successfully!`);
        onSuccess?.(created);
        onClose();
      }
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.details) {
        Object.entries(apiErr.details).forEach(([field, msg]) => {
          setError(field as keyof CreateTicketTypeFormValues, {
            type: 'server',
            message: Array.isArray(msg) ? msg.join(', ') : String(msg),
          });
        });
      }
      toast.error(apiErr.message || 'Failed to save ticket tier');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto overscroll-contain bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-8 text-[var(--fg)] shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-[var(--fg)] text-[var(--bg)]">
              <Ticket size={16} />
            </span>
            <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
              {isEdit ? 'Modify Ticket Tier' : 'New Ticket Tier'}
            </span>
          </div>

          <DialogTitle asChild className="text-lg sm:text-lg font-bold">
            <h3>{isEdit ? `Edit: ${initialData.name}` : 'Configure Ticket Tier'}</h3>
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--muted)]">
            Define ticket naming, Ethiopian Birr pricing (or free admission), overall capacity, and
            per-person purchase limits.
          </DialogDescription>
        </DialogHeader>

        {isEdit && (
          <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-mono flex items-start gap-2">
            <Info size={16} className="shrink-0 mt-0.5" />
            <span>
              Price adjustments only affect new orders. Attendees who already placed orders will not
              be affected.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          {/* Tier Name */}
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
              Tier Name *
            </label>
            <input
              type="text"
              disabled={isSubmitting}
              placeholder="e.g. VIP Front Lounge / General Admission"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-bold text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.name.message}</p>
            )}
          </div>

          {/* Pricing & Capacity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
                Price in Birr (ETB) *
              </label>
              <div className="relative">
                <input
                  type="text"
                  disabled={isSubmitting}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono font-bold text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
                  {...register('price')}
                />
              </div>
              <span className="text-[10px] font-mono text-[var(--muted)]">
                Enter 0 or 0.00 for free admission
              </span>
              {errors.price && (
                <p className="mt-0.5 text-xs font-mono text-rose-400">{errors.price.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
                Total Capacity *
              </label>
              <input
                type="number"
                disabled={isSubmitting}
                placeholder="100"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
                {...register('quantity', {
                  setValueAs: (v) =>
                    v === '' || v === null || v === undefined || Number.isNaN(Number(v))
                      ? 0
                      : Number(v),
                })}
              />
              {isEdit && (
                <span className="text-[10px] font-mono text-[var(--muted)]">
                  Min {soldCount} (already sold/reserved)
                </span>
              )}
              {errors.quantity && (
                <p className="mt-0.5 text-xs font-mono text-rose-400">{errors.quantity.message}</p>
              )}
            </div>
          </div>

          {/* Purchase Limit */}
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
              Purchase Limit per Order
            </label>
            <input
              type="number"
              disabled={isSubmitting}
              placeholder="e.g. 4 (Leave empty for no limit)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-sm font-mono text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('purchaseLimit', {
                setValueAs: (v) =>
                  v === '' || v === null || v === undefined || Number.isNaN(Number(v))
                    ? null
                    : Number(v),
              })}
            />
            {errors.purchaseLimit && (
              <p className="mt-1 text-xs font-mono text-rose-400">
                {errors.purchaseLimit.message}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-[var(--muted)] mb-1">
              Perks & Description (Optional)
            </label>
            <textarea
              rows={2}
              disabled={isSubmitting}
              placeholder="e.g. Front stage access, complimentary drink, private bar..."
              className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--fg)] focus:outline-none focus:border-[var(--fg)] disabled:opacity-50"
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs font-mono text-rose-400">{errors.description.message}</p>
            )}
          </div>

          {/* Dialog Actions */}
          <div className="pt-4 border-t border-[var(--line)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[var(--line)] bg-[var(--bg)] font-mono text-xs uppercase text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--fg)] transition-all"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all shadow-md disabled:opacity-50"
            >
              {isSubmitting
                ? 'Saving Tier...'
                : isEdit
                ? 'Save Changes'
                : 'Create Tier'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
