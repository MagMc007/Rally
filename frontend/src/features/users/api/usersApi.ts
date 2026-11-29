import { baseApi } from '@/lib/api/baseApi';
import type { PaginationMeta } from '@/types/api';
import type { UserRole } from '@/types/common';
import type {
  UserProfile,
  UpdateProfileRequest,
  PublicUserProfile,
  AdminUserListItem,
  UserRoleChangeResult,
} from '../types/user.types';

/**
 * Query parameters accepted by the administrative user directory.
 */
interface AdminUserListQuery {
  role?: UserRole;
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * Paginated admin user list after the API envelope has been unwrapped.
 */
interface AdminUserListResponse {
  items: AdminUserListItem[];
  meta: PaginationMeta;
}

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

    /**
     * Retrieves a paginated user directory with optional role and search filters.
     *
     * @param {AdminUserListQuery} params Role, search and pagination filters
     * @returns {Promise<AdminUserListResponse>} Paginated admin user rows
     */
    adminListUsers: builder.query<AdminUserListResponse, AdminUserListQuery>({
      query: (params) => ({
        url: '/api/users',
        method: 'GET',
        params,
      }),
      providesTags: (result) => [
        { type: 'User' as const, id: 'LIST' },
        ...(result?.items.map((user) => ({ type: 'User' as const, id: user.id })) ?? []),
      ],
    }),

    /**
     * Changes a user's role. The backend enforces last-admin protection.
     *
     * @param {{ id: string; role: UserRole }} params Target user and new role
     * @returns {Promise<UserRoleChangeResult>} Updated user projection
     */
    changeUserRole: builder.mutation<
      UserRoleChangeResult,
      { id: string; role: UserRole }
    >({
      query: ({ id, role }) => ({
        url: `/api/users/${id}/role`,
        method: 'PATCH',
        body: { role },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'User' as const, id: 'LIST' },
        { type: 'User' as const, id },
      ],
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
  useAdminListUsersQuery,
  useLazyAdminListUsersQuery,
  useChangeUserRoleMutation,
} = usersApi;

