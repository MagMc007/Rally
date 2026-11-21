import { baseApi } from '@/lib/api/baseApi';
import type { ApiError } from '@/types/api';
import type {
  CreateOrderRequest,
  Order,
  OrderListQuery,
  OrderListResponse,
} from '../types/order.types';

/** Event context supplied by the caller so tier availability can be refreshed after a conflict. */
export type CreateOrderArg = CreateOrderRequest & { eventId?: string };

type OrderCacheTag = {
  type: 'OrderList' | 'TicketType' | 'Ticket' | 'Order';
  id: string;
};

const INVENTORY_ERROR_CODES = new Set([
  'INSUFFICIENT_STOCK',
  'SOLD_OUT',
  'CONFLICT',
  'PURCHASE_LIMIT_EXCEEDED',
]);

/**
 * Computes cache tags to invalidate after a create-order attempt.
 * Successful holds refresh the order list, tier availability and issued tickets;
 * inventory conflicts refresh only the affected tier collection.
 *
 * @param {Order | undefined} result Order returned by the API, when the request succeeded
 * @param {unknown} error Normalized error returned by the API, when the request failed
 * @param {string} [eventId] Event identifier supplied by the calling selector
 * @returns {OrderCacheTag[]} Cache tags to invalidate
 */
export function getCreateOrderInvalidationTags(
  result: Order | undefined,
  error: unknown,
  eventId?: string
): OrderCacheTag[] {
  if (error) {
    const code = (error as ApiError)?.code;
    if (eventId && typeof code === 'string' && INVENTORY_ERROR_CODES.has(code)) {
      return [{ type: 'TicketType', id: eventId }];
    }
    return [];
  }

  const tags: OrderCacheTag[] = [{ type: 'OrderList', id: 'LIST' }];
  const resolvedEventId = result?.ticketType?.eventId ?? eventId;
  if (resolvedEventId) {
    tags.push({ type: 'TicketType', id: resolvedEventId });
  }
  tags.push({ type: 'Ticket', id: 'LIST' });
  return tags;
}

/**
 * Order creation and retrieval endpoints injected into the central API slice.
 */
export const ordersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Lists the authenticated user's orders with status filtering and pagination.
     *
     * @param {OrderListQuery} [params] Optional status, page and limit filters
     * @returns {Promise<OrderListResponse>} Paginated orders and response metadata
     */
    listOrders: builder.query<OrderListResponse, OrderListQuery | void>({
      query: (params) => ({
        url: '/api/orders',
        method: 'GET',
        params: params || {},
      }),
      providesTags: (): OrderCacheTag[] => [{ type: 'OrderList', id: 'LIST' }],
    }),

    /**
     * Creates a held order for a single ticket tier.
     * The caller-supplied eventId is used only for cache invalidation and is never sent to the API.
     *
     * @param {CreateOrderArg} params Ticket tier, quantity and optional event context
     * @returns {Promise<Order>} Created or existing unexpired order
     */
    createOrder: builder.mutation<Order, CreateOrderArg>({
      query: ({ ticketTypeId, quantity }) => ({
        url: '/api/orders',
        method: 'POST',
        body: { ticketTypeId, quantity },
      }),
      invalidatesTags: (result, error, { eventId }) =>
        getCreateOrderInvalidationTags(result, error, eventId),
    }),

    /**
     * Retrieves full order details, including the latest payment and issued tickets.
     *
     * @param {string} id Unique order identifier
     * @returns {Promise<Order>} Order detail payload
     */
    getOrder: builder.query<Order, string>({
      query: (id) => ({
        url: `/api/orders/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useListOrdersQuery,
  useCreateOrderMutation,
  useGetOrderQuery,
  useLazyGetOrderQuery,
} = ordersApi;
