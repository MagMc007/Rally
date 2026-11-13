import { baseApi } from './baseApi';
import type { HealthData } from '@/types/api';

/**
 * Health check and system diagnostic API endpoints.
 */
export const healthApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getHealth: builder.query<HealthData, void>({
      query: () => '/health',
      providesTags: ['AdminDashboard'],
    }),
  }),
});

export const { useGetHealthQuery, useLazyGetHealthQuery } = healthApi;

