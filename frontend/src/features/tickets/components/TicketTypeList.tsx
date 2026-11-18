'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Edit2, Plus, Ticket, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TicketTypeForm } from './TicketTypeForm';
import { useDeleteTicketTypeMutation } from '../api/ticketsApi';
import type { TicketTypeTier } from '../types/ticket.types';
import type { ApiError } from '@/types/api';

export interface TicketTypeListProps {
  eventId: string;
  ticketTypes: TicketTypeTier[];
  isLocked?: boolean;
}

/**
 * Ticket tiers management list presenting tier pricing, inventory allocation,
 * and purchase limits, guarded by deletion invariants for sold tiers.
 *
 * @param {TicketTypeListProps} props Component parameters
 * @returns {React.ReactElement} Ticket tiers collection manager
 */
export function TicketTypeList({
  eventId,
  ticketTypes,
  isLocked = false,
}: TicketTypeListProps): React.ReactElement {
  const [formOpen, setFormOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<TicketTypeTier | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [tierToDelete, setTierToDelete] = useState<TicketTypeTier | null>(null);

  const [deleteTier, { isLoading: isDeleting }] = useDeleteTicketTypeMutation();

  const handleOpenCreate = () => {
    setSelectedTier(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (tier: TicketTypeTier) => {
    setSelectedTier(tier);
    setFormOpen(true);
  };

  const handleOpenDelete = (tier: TicketTypeTier) => {
    if (tier.soldQuantity > 0) {
      toast.error('Cannot delete a ticket tier that has existing sales or active holds.');
      return;
    }
    setTierToDelete(tier);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!tierToDelete) return;

    try {
      await deleteTier({
        id: tierToDelete.id,
        eventId,
      }).unwrap();

      toast.success(`Ticket tier "${tierToDelete.name}" deleted successfully.`);
      setDeleteDialogOpen(false);
      setTierToDelete(null);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error(apiErr.message || 'Failed to delete ticket tier.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-sky-400 font-bold">
            Inventory & Tiers
          </span>
          <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-0.5">
            Ticket Tiers ({ticketTypes.length})
          </h2>
          <p className="text-xs text-[var(--muted)] mt-1">
            Configure admission tiers, pricing in ETB, overall capacity, and maximum tickets per
            order.
          </p>
        </div>

        {!isLocked && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all flex items-center gap-1.5 self-start sm:self-auto shadow-md"
          >
            <Plus size={14} />
            <span>Add Ticket Tier</span>
          </button>
        )}
      </div>

      {/* Empty State */}
      {ticketTypes.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-3xl bg-[var(--surface)] border border-dashed border-[var(--line)] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center mx-auto text-[var(--muted)]">
            <Ticket size={20} />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold uppercase tracking-tight text-[var(--fg)]">
              No Ticket Tiers Configured
            </h3>
            <p className="text-xs text-[var(--muted)] max-w-sm mx-auto font-mono">
              Events require at least one ticket tier before they can be published and discovered by
              attendees.
            </p>
          </div>

          {!isLocked && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-5 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] inline-flex items-center gap-1.5 transition-all shadow-md"
            >
              <Plus size={14} />
              <span>Configure First Tier</span>
            </button>
          )}
        </div>
      ) : (
        /* Tiers Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ticketTypes.map((tier) => {
            const isFree = Number(tier.price) === 0;
            const hasSales = (tier.soldQuantity ?? 0) > 0;
            const fillPercent =
              tier.quantity > 0
                ? Math.min(100, Math.round(((tier.soldQuantity ?? 0) / tier.quantity) * 100))
                : 0;

            return (
              <div
                key={tier.id}
                className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] space-y-4 shadow-sm hover:border-[var(--fg)] transition-all flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
                        {tier.name}
                      </h4>
                      {tier.description && (
                        <p className="text-xs text-[var(--muted)] mt-0.5 line-clamp-2">
                          {tier.description}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-base font-extrabold text-[var(--fg)]">
                        {isFree ? (
                          <span className="text-emerald-400">FREE</span>
                        ) : (
                          `${Number(tier.price).toLocaleString()} ETB`
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Stock Metrics Bar */}
                  <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[var(--muted)]">Capacity & Sales:</span>
                      <span className="text-[var(--fg)] font-bold">
                        {tier.soldQuantity} / {tier.quantity} ({fillPercent}%)
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-[var(--bg)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${fillPercent}%`,
                          background: 'var(--rainbow)',
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--muted)] pt-0.5">
                      <span>Available: {tier.available}</span>
                      <span>
                        Limit:{' '}
                        {tier.purchaseLimit
                          ? `${tier.purchaseLimit} / person`
                          : 'No order limit'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tier Actions */}
                {!isLocked && (
                  <div className="pt-3 border-t border-[var(--line)] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(tier)}
                      className="px-3 py-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] font-mono text-xs uppercase text-[var(--fg)] hover:border-[var(--fg)] flex items-center gap-1 transition-all"
                    >
                      <Edit2 size={12} />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={hasSales}
                      onClick={() => handleOpenDelete(tier)}
                      className={`px-3 py-1.5 rounded-xl border font-mono text-xs uppercase flex items-center gap-1 transition-all ${
                        hasSales
                          ? 'border-[var(--line)] text-[var(--muted)] opacity-40 cursor-not-allowed'
                          : 'border-rose-500/30 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20'
                      }`}
                      title={
                        hasSales
                          ? 'Cannot delete a tier with existing sales or holds'
                          : 'Delete tier'
                      }
                    >
                      <Trash2 size={12} />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Ticket Tier Form Modal */}
      <TicketTypeForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        eventId={eventId}
        initialData={selectedTier}
        mode={selectedTier ? 'edit' : 'create'}
      />

      {/* Deletion Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false);
          setTierToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Ticket Tier"
        description={`Are you sure you want to delete the "${tierToDelete?.name}" ticket tier? This action cannot be undone.`}
        confirmLabel="Delete Tier"
        cancelLabel="Cancel"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
}

