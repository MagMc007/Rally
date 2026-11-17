import { baseApi } from '@/lib/api/baseApi';
import type { ApiError } from '@/types/api';
import type {
  OrganizerApplication,
  ApplyOrganizerRequest,
} from '../types/organizer.types';

/**
 * Organizer onboarding and verification application API endpoints.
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
  }),
  overrideExisting: false,
});

export const {
  useGetMyApplicationQuery,
  useLazyGetMyApplicationQuery,
  useApplyOrganizerMutation,
} = organizerApi;

