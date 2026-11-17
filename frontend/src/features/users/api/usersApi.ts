import { baseApi } from '@/lib/api/baseApi';
import type {
  UserProfile,
  UpdateProfileRequest,
  PublicUserProfile,
} from '../types/user.types';

/**
 * User account profile management and public projection API endpoints.
 * Injected dynamically into the centralized baseApi slice.
 */
export const usersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Retrieves the authenticated user's private profile including verified email.
     *
     * @returns {Promise<UserProfile>} Private user profile entity
     */
    getProfile: builder.query<UserProfile, void>({
      query: () => ({
        url: '/api/users/me',
        method: 'GET',
      }),
      providesTags: ['User', 'Me'],
    }),

    /**
     * Updates the authenticated user's name and unique username handle.
     *
     * @param {UpdateProfileRequest} body Profile update attributes (name, username)
     * @returns {Promise<UserProfile>} Updated user profile entity
     */
    updateProfile: builder.mutation<UserProfile, UpdateProfileRequest>({
      query: (body) => ({
        url: '/api/users/me',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['User', 'Me', 'Auth'],
    }),

    /**
     * Retrieves a user's public projection by UUID with sensitive contact info excluded.
     *
     * @param {string} id User UUID
     * @returns {Promise<PublicUserProfile>} Public user projection
     */
    getPublicProfile: builder.query<PublicUserProfile, string>({
      query: (id) => ({
        url: `/api/users/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'User' as const, id }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetProfileQuery,
  useLazyGetProfileQuery,
  useUpdateProfileMutation,
  useGetPublicProfileQuery,
  useLazyGetPublicProfileQuery,
} = usersApi;

