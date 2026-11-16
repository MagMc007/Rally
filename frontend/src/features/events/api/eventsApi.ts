import { baseApi } from '@/lib/api/baseApi';
import type {
  EventDetail,
  EventListQuery,
  EventListResponse,
  TicketTypeTier,
} from '../types/event.types';

/**
 * Event discovery and ticket type sub-resource API endpoints.
 * Injected dynamically into the central baseApi slice.
 */
export const eventsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Retrieves a paginated list of publicly discoverable events or personal organizer events.
     *
     * @param {EventListQuery} [params] Query filters including search, category, venue, city, and dates
     * @returns {Promise<EventListResponse>} Paginated event collection and metadata
     */
    listEvents: builder.query<EventListResponse, EventListQuery | void>({
      query: (params) => ({
        url: '/api/events',
        method: 'GET',
        params: params || {},
      }),
      providesTags: (result) =>
        result?.items
          ? [
              { type: 'EventList' as const, id: 'LIST' },
              ...result.items.map((event) => ({ type: 'Event' as const, id: event.id })),
            ]
          : [{ type: 'EventList' as const, id: 'LIST' }],
    }),

    /**
     * Retrieves comprehensive event details and ticket tiers summary by event UUID.
     *
     * @param {string} id Unique event identifier
     * @returns {Promise<EventDetail>} Full event detail payload
     */
    getEvent: builder.query<EventDetail, string>({
      query: (id) => ({
        url: `/api/events/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Event' as const, id }],
    }),

    /**
     * Retrieves live ticket tiers and remaining inventory allocations for a given event.
     *
     * @param {string} eventId Unique event identifier
     * @returns {Promise<TicketTypeTier[]>} Array of active ticket tiers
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
  }),
  overrideExisting: false,
});

export const {
  useListEventsQuery,
  useLazyListEventsQuery,
  useGetEventQuery,
  useLazyGetEventQuery,
  useListTicketTypesQuery,
  useLazyListTicketTypesQuery,
} = eventsApi;

