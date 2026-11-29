import { baseApi } from '@/lib/api/baseApi';
import type { ApiError, PaginationMeta } from '@/types/api';
import type { OrganizerVerificationStatus } from '@/types/common';
import type {
  OrganizerApplication,
  ApplyOrganizerRequest,
  RejectApplicationRequest,
} from '../types/organizer.types';

/**
 * Query parameters accepted by the administrative application list.
 */
interface AdminApplicationListQuery {
  status?: OrganizerVerificationStatus;
  page?: number;
  limit?: number;
}

/**
 * Paginated application list after the API envelope has been unwrapped.
 */
interface AdminApplicationListResponse {
  items: OrganizerApplication[];
  meta: PaginationMeta;
}

import type {
  OrganizerDashboardData,
  EventSalesData,
  EventAttendeesData,
  EventAnalyticsData,
  AttendeeExportResult,
  EventReportQuery,
  EventAttendeesQuery,
  AttendeeExportQuery,
} from '../types/report.types';

/**
 * Reads a CSV download response without generating content in the browser.
 * JSON error envelopes are returned as parsed objects so the shared base query
 * can normalize them; successful streams are returned with the server filename.
 *
 * @param {Response} response Raw fetch response from the export endpoint
 * @returns {Promise<unknown>} Parsed error payload or the downloaded blob result
 */
async function handleAttendeeExportResponse(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return response.json();
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const filenameMatch = /filename="?([^";]+)"?/i.exec(disposition);

  return {
    blob,
    filename: filenameMatch?.[1]?.trim() || 'attendees.csv',
  } satisfies AttendeeExportResult;
}

/**
 * Organizer onboarding and reporting API endpoints.
 * Injected dynamically into the centralized baseApi slice.
 */
export const organizerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Retrieves the authenticated user's current organizer verification application.
     * Intercepts 404 responses when no application has been submitted yet and returns null.
     *
     * @returns {Promise<OrganizerApplication | null>} Active application or null
     */
    getMyApplication: builder.query<OrganizerApplication | null, void>({
      queryFn: async (_arg, _queryApi, _extraOptions, fetchWithBQ) => {
        const result = await fetchWithBQ({
          url: '/api/organizers/application',
          method: 'GET',
        });

        if (result.error) {
          const apiError = result.error as ApiError;
          // When no application exists, the backend returns 404 Not Found
          if (apiError.status === 404) {
            return { data: null };
          }
          return { error: apiError };
        }

        return { data: result.data as OrganizerApplication };
      },
      providesTags: ['Application'],
    }),

    /**
     * Submits a new verification application or reapplies after previous rejection.
     *
     * @param {ApplyOrganizerRequest} body Application details (businessName, phone, description, documentUrl)
     * @returns {Promise<OrganizerApplication>} Created or updated application record
     */
    applyOrganizer: builder.mutation<OrganizerApplication, ApplyOrganizerRequest>({
      query: (body) => ({
        url: '/api/organizers/apply',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Application'],
    }),

    /**
     * Retrieves a paginated verification queue for platform administrators.
     *
     * @param {AdminApplicationListQuery} params Status and pagination filters
     * @returns {Promise<AdminApplicationListResponse>} Paginated applications
     */
    listApplications: builder.query<AdminApplicationListResponse, AdminApplicationListQuery>({
      query: (params) => ({
        url: '/api/organizers/applications',
        method: 'GET',
        params,
      }),
      providesTags: (result) => [
        { type: 'Application' as const, id: 'LIST' },
        ...(result?.items.map((application) => ({
          type: 'Application' as const,
          id: application.id,
        })) ?? []),
      ],
    }),

    /**
     * Retrieves one verification application for administrative review.
     *
     * @param {string} id Application UUID
     * @returns {Promise<OrganizerApplication>} Application with applicant details
     */
    getApplicationById: builder.query<OrganizerApplication, string>({
      query: (id) => ({
        url: `/api/organizers/applications/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Application' as const, id }],
    }),

    /**
     * Approves a pending application and promotes the applicant to ORGANIZER.
     *
     * @param {string} id Application UUID
     * @returns {Promise<OrganizerApplication>} Resolved application record
     */
    approveApplication: builder.mutation<OrganizerApplication, string>({
      query: (id) => ({
        url: `/api/organizers/applications/${id}/approve`,
        method: 'PATCH',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Application' as const, id: 'LIST' },
        { type: 'Application' as const, id },
        'Me',
        { type: 'User' as const, id: 'LIST' },
      ],
    }),

    /**
     * Rejects a pending application with a mandatory reason.
     *
     * @param {{ id: string; rejectionReason: string }} params Application and reason
     * @returns {Promise<OrganizerApplication>} Resolved application record
     */
    rejectApplication: builder.mutation<
      OrganizerApplication,
      RejectApplicationRequest & { id: string }
    >({
      query: ({ id, rejectionReason }) => ({
        url: `/api/organizers/applications/${id}/reject`,
        method: 'PATCH',
        body: { rejectionReason },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Application' as const, id: 'LIST' },
        { type: 'Application' as const, id },
        'Me',
      ],
    }),

    /**
     * Retrieves cross-event totals and financial metrics for the current organizer.
     *
     * @returns {Promise<OrganizerDashboardData>} Dashboard aggregates from the API
     */
    getOrganizerDashboard: builder.query<OrganizerDashboardData, void>({
      query: () => ({
        url: '/api/organizers/dashboard',
        method: 'GET',
      }),
      providesTags: [{ type: 'OrganizerDashboard' as const, id: 'LIST' }],
    }),

    /**
     * Retrieves the sales breakdown for one owned event.
     *
     * @param {EventReportQuery} args Event identifier and optional ISO date boundaries
     * @returns {Promise<EventSalesData>} Revenue figures and per-tier sales
     */
    getEventSales: builder.query<EventSalesData, EventReportQuery>({
      query: ({ eventId, from, to }) => ({
        url: `/api/events/${eventId}/sales`,
        method: 'GET',
        params: { from, to },
      }),
      providesTags: (_result, _error, { eventId }) => [
        { type: 'EventSales' as const, id: eventId },
      ],
    }),

    /**
     * Retrieves the paginated attendee roster for one owned event.
     *
     * @param {EventAttendeesQuery} args Event identifier, filters and pagination
     * @returns {Promise<EventAttendeesData>} Attendee rows and pagination metadata
     */
    getEventAttendees: builder.query<EventAttendeesData, EventAttendeesQuery>({
      query: ({ eventId, search, status, page, limit }) => ({
        url: `/api/events/${eventId}/attendees`,
        method: 'GET',
        params: { search, status, page, limit },
      }),
      providesTags: (_result, _error, { eventId }) => [
        { type: 'Attendee' as const, id: eventId },
      ],
    }),

    /**
     * Retrieves check-in, capacity and daily sales metrics for one owned event.
     *
     * @param {EventReportQuery} args Event identifier and optional ISO date boundaries
     * @returns {Promise<EventAnalyticsData>} Backend-computed analytics payload
     */
    getEventAnalytics: builder.query<EventAnalyticsData, EventReportQuery>({
      query: ({ eventId, from, to }) => ({
        url: `/api/events/${eventId}/analytics`,
        method: 'GET',
        params: { from, to },
      }),
      providesTags: (_result, _error, { eventId }) => [
        { type: 'EventAnalytics' as const, id: eventId },
      ],
    }),

    /**
     * Downloads the filtered attendee roster as a CSV attachment.
     * Triggered on demand and intentionally uncached.
     *
     * @param {AttendeeExportQuery} args Event identifier and optional roster filters
     * @returns {Promise<AttendeeExportResult>} Downloaded blob and server filename
     */
    exportEventAttendees: builder.mutation<AttendeeExportResult, AttendeeExportQuery>({
      query: ({ eventId, search, status }) => ({
        url: `/api/events/${eventId}/attendees/export`,
        method: 'GET',
        params: { search, status },
        responseHandler: handleAttendeeExportResponse,
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMyApplicationQuery,
  useLazyGetMyApplicationQuery,
  useApplyOrganizerMutation,
  useListApplicationsQuery,
  useLazyListApplicationsQuery,
  useGetApplicationByIdQuery,
  useApproveApplicationMutation,
  useRejectApplicationMutation,
  useGetOrganizerDashboardQuery,
  useGetEventSalesQuery,
  useGetEventAttendeesQuery,
  useGetEventAnalyticsQuery,
  useExportEventAttendeesMutation,
} = organizerApi;
