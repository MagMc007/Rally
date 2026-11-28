import { baseApi } from '@/lib/api/baseApi';
import { resetAuthState, setSessionExpired } from '@/store/slices/authSlice';
import type {
  AuthResponse,
  AuthUser,
  LoginCredentials,
  SignupRequest,
} from '../types/auth.types';

function syncSessionOnAuth(
  dispatch: (action: unknown) => unknown,
  user?: AuthUser
): void {
  if (user) {
    dispatch(authApi.util.updateQueryData('getMe', undefined, () => user));
  }
  dispatch(setSessionExpired(false));
}

/**
 * Authentication and session management API slice.
 * Dynamically injects endpoints into the root baseApi instance.
 */
export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({

    getMe: builder.query<AuthUser, void>({
      query: () => '/api/auth/me',
      providesTags: ['Auth', 'Me'],
    }),

    login: builder.mutation<AuthResponse, LoginCredentials>({
      query: (credentials) => ({
        url: '/api/auth/login',
        method: 'POST',
        body: credentials,
      }),
      invalidatesTags: ['Auth', 'Me'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          syncSessionOnAuth(dispatch, data?.user);
        } catch {
          // Errors handled by caller or baseQuery
        }
      },
    }),

    /**
     * Registers a new account and establishes session cookies.
     */
    signup: builder.mutation<AuthResponse, SignupRequest>({
      query: (payload) => ({
        url: '/api/auth/signup',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Auth', 'Me'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          syncSessionOnAuth(dispatch, data?.user);
        } catch {
          // Errors handled by caller or baseQuery
        }
      },
    }),

    /**
     * Clears authentication session cookies and resets the API cache.
     */
    logout: builder.mutation<{ success: boolean; message: string }, void>({
      query: () => ({
        url: '/api/auth/logout',
        method: 'POST',
      }),
      invalidatesTags: ['Auth', 'Me'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // Reset client state even if network call encounters an issue
        } finally {
          dispatch(authApi.util.updateQueryData('getMe', undefined, () => null as unknown as AuthUser));
          dispatch(baseApi.util.resetApiState());
          dispatch(resetAuthState());
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMeQuery,
  useLazyGetMeQuery,
  useLoginMutation,
  useSignupMutation,
  useLogoutMutation,
} = authApi;

