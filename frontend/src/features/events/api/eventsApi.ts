import { baseApi } from '@/lib/api/baseApi';
import type {
  CreateEventRequest,
  EventDetail,
  EventListQuery,
  EventListResponse,
  ModerateEventRequest,
  ModerationEventListResponse,
  ModerationEventQuery,
  UpdateEventRequest,
} from '../types/event.types';

/**
 * Event discovery and management API endpoints.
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
      providesTags: (result, _error, params) => {
        const isMine = params && typeof params === 'object' && params.mine;
        const tagList: Array<{ type: 'Event' | 'EventList' | 'MyEvents'; id: string }> = isMine
          ? [{ type: 'MyEvents' as const, id: 'LIST' }]
          : [{ type: 'EventList' as const, id: 'LIST' }];

        if (result?.items) {
          tagList.push(...result.items.map((event) => ({ type: 'Event' as const, id: event.id })));
        }

        return tagList;
      },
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
     * Creates a new event record in draft status for an authenticated organizer.
     *
     * @param {CreateEventRequest} body Event creation details
     * @returns {Promise<EventDetail>} Newly created event details
     */
    createEvent: builder.mutation<EventDetail, CreateEventRequest>({
      query: (body) => ({
        url: '/api/events',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        { type: 'EventList' as const, id: 'LIST' },
        { type: 'MyEvents' as const, id: 'LIST' },
      ],
    }),

    /**
     * Updates an existing event's details.
     *
     * @param {{ id: string; data: UpdateEventRequest }} params Event ID and modified fields
     * @returns {Promise<EventDetail>} Updated event record
     */
    updateEvent: builder.mutation<EventDetail, { id: string; data: UpdateEventRequest }>({
      query: ({ id, data }) => ({
        url: `/api/events/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Event' as const, id },
        { type: 'EventList' as const, id: 'LIST' },
        { type: 'MyEvents' as const, id: 'LIST' },
      ],
    }),

    /**
     * Deletes an event in DRAFT status.
     *
     * @param {string} id Unique event identifier
     * @returns {Promise<{ id: string; deleted: boolean }>} Deletion confirmation
     */
    deleteEvent: builder.mutation<{ id: string; deleted: boolean }, string>({
      query: (id) => ({
        url: `/api/events/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Event' as const, id },
        { type: 'EventList' as const, id: 'LIST' },
        { type: 'MyEvents' as const, id: 'LIST' },
      ],
    }),

    /**
     * Publishes a draft event, transitioning its lifecycle state to PUBLISHED.
     *
     * @param {string} id Unique event identifier
     * @returns {Promise<EventDetail>} Published event details
     */
    publishEvent: builder.mutation<EventDetail, string>({
      query: (id) => ({
        url: `/api/events/${id}/publish`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Event' as const, id },
        { type: 'EventList' as const, id: 'LIST' },
        { type: 'MyEvents' as const, id: 'LIST' },
      ],
    }),

    /**
     * Retrieves the administrative moderation queue or approved event listing.
     *
     * @param {ModerationEventQuery} [params] Moderation status and pagination filters
     * @returns {Promise<ModerationEventListResponse>} Paginated moderation rows
     */
    listModerationEvents: builder.query<
      ModerationEventListResponse,
      ModerationEventQuery | void
    >({
      query: (params) => ({
        url: '/api/events/moderation',
        method: 'GET',
        params: params || {},
      }),
      providesTags: (result) => [
        { type: 'Moderation' as const, id: 'LIST' },
        ...(result?.items.map((event) => ({ type: 'Event' as const, id: event.id })) ?? []),
      ],
    }),

    /**
     * Applies an administrative moderation action to an event.
     *
     * @param {{ id: string; data: ModerateEventRequest }} params Event and moderation payload
     * @returns {Promise<EventDetail>} Updated event record
     */
    moderateEvent: builder.mutation<
      EventDetail,
      { id: string; data: ModerateEventRequest }
    >({
      query: ({ id, data }) => ({
        url: `/api/events/${id}/moderate`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Moderation' as const, id: 'LIST' },
        { type: 'Event' as const, id },
        { type: 'EventList' as const, id: 'LIST' },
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
  useCreateEventMutation,
  useUpdateEventMutation,
  useDeleteEventMutation,
  usePublishEventMutation,
  useListModerationEventsQuery,
  useLazyListModerationEventsQuery,
  useModerateEventMutation,
} = eventsApi;
