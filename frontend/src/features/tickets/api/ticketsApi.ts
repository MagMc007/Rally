import { baseApi } from '@/lib/api/baseApi';
import type {
  CreateTicketTypeRequest,
  TicketTypeTier,
  UpdateTicketTypeRequest,
} from '../types/ticket.types';

/**
 * Ticket tier configuration and inventory management API endpoints.
 * Injected dynamically into the central baseApi slice.
 */
export const ticketsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Lists all ticket tiers configured for a given event with live availability metrics.
     *
     * @param {string} eventId Unique event identifier
     * @returns {Promise<TicketTypeTier[]>} Collection of ticket tiers
     */
    listTicketTypes: builder.query<TicketTypeTier[], string>({
      query: (eventId) => ({
        url: `/api/events/${eventId}/ticket-types`,
        method: 'GET',
      }),
      providesTags: (_result, _error, eventId) => [
        { type: 'TicketType' as const, id: eventId },
      ],
    }),

    /**
     * Configures a new sellable ticket tier for an event.
     *
     * @param {CreateTicketTypeRequest} params Tier details and target event ID
     * @returns {Promise<TicketTypeTier>} Created ticket tier record
     */
    createTicketType: builder.mutation<
      TicketTypeTier,
      { eventId: string; data: Omit<CreateTicketTypeRequest, 'eventId'> }
    >({
      query: ({ eventId, data }) => ({
        url: `/api/events/${eventId}/ticket-types`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_result, _error, { eventId }) => [
        { type: 'TicketType' as const, id: eventId },
        { type: 'Event' as const, id: eventId },
        { type: 'EventList' as const, id: 'LIST' },
        { type: 'MyEvents' as const, id: 'LIST' },
      ],
    }),

    /**
     * Updates an existing ticket tier's attributes (price, capacity, purchase limit).
     *
     * @param {{ id: string; eventId?: string; data: Omit<UpdateTicketTypeRequest, 'id'> }} params Target tier ID and update payload
     * @returns {Promise<TicketTypeTier>} Updated ticket tier record
     */
    updateTicketType: builder.mutation<
      TicketTypeTier,
      { id: string; eventId?: string; data: Omit<UpdateTicketTypeRequest, 'id'> }
    >({
      query: ({ id, data }) => ({
        url: `/api/ticket-types/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, _error, { eventId }) => {
        const targetEventId = result?.eventId || eventId;
        return targetEventId
          ? [
              { type: 'TicketType' as const, id: targetEventId },
              { type: 'Event' as const, id: targetEventId },
              { type: 'MyEvents' as const, id: 'LIST' },
            ]
          : [
              { type: 'TicketType' as const, id: 'LIST' },
              { type: 'MyEvents' as const, id: 'LIST' },
            ];
      },
    }),

    /**
     * Deletes an unsold ticket tier.
     *
     * @param {{ id: string; eventId: string }} params Target tier ID and associated event ID
     * @returns {Promise<{ message: string }>} Deletion confirmation message
     */
    deleteTicketType: builder.mutation<{ message: string }, { id: string; eventId: string }>({
      query: ({ id }) => ({
        url: `/api/ticket-types/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { eventId }) => [
        { type: 'TicketType' as const, id: eventId },
        { type: 'Event' as const, id: eventId },
        { type: 'MyEvents' as const, id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useListTicketTypesQuery,
  useLazyListTicketTypesQuery,
  useCreateTicketTypeMutation,
  useUpdateTicketTypeMutation,
  useDeleteTicketTypeMutation,
} = ticketsApi;

