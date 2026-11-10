import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

/**
 * Creates a fetch implementation that aborts requests exceeding the configured timeout.
 *
 * @param {number} [timeoutMs=env.SUPABASE_TIMEOUT_MS]
 * @param {typeof globalThis.fetch} [baseFetch=globalThis.fetch]
 * @returns {typeof globalThis.fetch}
 */
export function createTimeoutFetch(timeoutMs = env.SUPABASE_TIMEOUT_MS, baseFetch = globalThis.fetch) {
  return async (input, init = {}) => {
    const controller = new AbortController();
    const externalSignal = init.signal;

    const onExternalAbort = () => {
      controller.abort(externalSignal.reason);
    };

    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort(externalSignal.reason);
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const timer = setTimeout(() => {
      controller.abort(new Error(`Supabase request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    timer.unref?.();

    try {
      return await baseFetch(input, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  };
}

const supabaseFetch = createTimeoutFetch(env.SUPABASE_TIMEOUT_MS);

// Standard Supabase client (used for public auth token verification)
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  global: {
    fetch: supabaseFetch,
  },
});

// Admin Supabase client (service role, used for administrative operations)
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  global: {
    fetch: supabaseFetch,
  },
});

export default supabase;
