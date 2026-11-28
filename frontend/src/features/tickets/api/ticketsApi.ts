import { baseApi } from '@/lib/api/baseApi';
import type {
  CreateTicketTypeRequest,
  ListTicketsQuery,
  Ticket,
  TicketListResponse,
  TicketQrRequest,
  TicketQrResponse,
  TicketTypeTier,
  UpdateTicketTypeRequest,
} from '../types/ticket.types';
import type { CheckInRequest, CheckInResult } from '../types/checkIn.types';

/**
 * Ticket tier configuration and inventory management API endpoints.
 * Injected dynamically into the central baseApi slice.
 */
export const ticketsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Lists the authenticated user's issued ticket passes.
     *
     * @param {ListTicketsQuery} [params] Optional status, event and pagination filters
     * @returns {Promise<TicketListResponse>} Paginated passes and response metadata
     */
    listTickets: builder.query<TicketListResponse, ListTicketsQuery | void>({
      query: (params) => ({
        url: '/api/tickets',
        method: 'GET',
        params: params || {},
      }),
      providesTags: () => [{ type: 'Ticket' as const, id: 'LIST' }],
    }),

    /**
     * Retrieves a single issued pass by its identifier.
     *
     * @param {string} id Unique ticket identifier
     * @returns {Promise<Ticket>} Ticket pass details
     */
    getTicket: builder.query<Ticket, string>({
      query: (id) => ({
        url: `/api/tickets/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Ticket' as const, id }],
    }),

    /**
     * Retrieves the backend-rendered signed QR for a pass as a JSON data URL.
     *
     * @param {TicketQrRequest} params Ticket identifier and optional used-pass permission
     * @returns {Promise<TicketQrResponse>} QR data URL and pass metadata
     */
    getTicketQr: builder.query<TicketQrResponse, TicketQrRequest>({
      query: ({ ticketId, allowUsed }) => ({
        url: `/api/tickets/${ticketId}/qr`,
        method: 'GET',
        params: {
          format: 'json',
          ...(allowUsed === undefined ? {} : { allowUsed: String(allowUsed) }),
        },
      }),
      providesTags: (_result, _error, { ticketId }) => [
        { type: 'Ticket' as const, id: ticketId },
      ],
    }),

    /**
     * Redeems a signed pass at the door through the check-in endpoint.
     * Only a successful redemption refreshes the forward-looking report caches.
     *
     * @param {CheckInRequest} payload Signed token and the event being served
     * @returns {Promise<CheckInResult>} Confirmation returned by the backend
     */
    checkIn: builder.mutation<CheckInResult, CheckInRequest>({
      query: (payload) => ({
        url: '/api/tickets/check-in',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: (_result, error, { eventId }) =>
        error
          ? []
          : [
              { type: 'Attendee' as const, id: eventId },
              { type: 'EventAnalytics' as const, id: eventId },
            ],
    }),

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
  useListTicketsQuery,
  useGetTicketQuery,
  useLazyGetTicketQuery,
  useGetTicketQrQuery,
  useCheckInMutation,
  useListTicketTypesQuery,
  useLazyListTicketTypesQuery,
  useCreateTicketTypeMutation,
  useUpdateTicketTypeMutation,
  useDeleteTicketTypeMutation,
} = ticketsApi;

