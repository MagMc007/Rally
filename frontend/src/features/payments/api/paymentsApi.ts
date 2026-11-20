import { baseApi } from '@/lib/api/baseApi';
import type {
  InitiatePaymentRequest,
  InitiatePaymentResponse,
  PaymentDetails,
} from '../types/payment.types';

type PaymentCacheTag = {
  type: 'Order' | 'OrderList' | 'Transaction';
  id: string;
};

/**
 * Computes cache tags to invalidate after a checkout initiation attempt.
 * The order detail is refreshed so a returned payment is reflected without a manual reload.
 *
 * @param {string} orderId Identifier of the order entering checkout
 * @returns {PaymentCacheTag[]} Cache tags to invalidate
 */
export function getInitiatePaymentInvalidationTags(orderId: string): PaymentCacheTag[] {
  return [
    { type: 'Order', id: orderId },
    { type: 'OrderList', id: 'LIST' },
  ];
}

/**
 * Payment initiation and status endpoints injected into the central API slice.
 */
export const paymentsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Starts a hosted checkout session and returns the URL to navigate to.
     *
     * @param {InitiatePaymentRequest} body Identifier of the held order to pay for
     * @returns {Promise<InitiatePaymentResponse>} Checkout session details
     */
    initiatePayment: builder.mutation<InitiatePaymentResponse, InitiatePaymentRequest>({
      query: (body) => ({
        url: '/api/payments',
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { orderId }) =>
        getInitiatePaymentInvalidationTags(orderId),
    }),

    /**
     * Retrieves the current status of a payment.
     *
     * @param {string} id Unique payment identifier
     * @returns {Promise<PaymentDetails>} Payment detail payload
     */
    getPayment: builder.query<PaymentDetails, string>({
      query: (id) => ({
        url: `/api/payments/${id}`,
        method: 'GET',
      }),
      providesTags: (result, _error, id) => [
        { type: 'Transaction', id: result?.id ?? id },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useInitiatePaymentMutation,
  useGetPaymentQuery,
  useLazyGetPaymentQuery,
} = paymentsApi;
