'use client';

import React, { useEffect, Suspense } from 'react';
import { Provider } from 'react-redux';
import { setupListeners } from '@reduxjs/toolkit/query';
import { Toaster } from 'sonner';
import { store } from '@/store';
import { SessionExpiredDialog } from '@/features/auth';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    return setupListeners(store.dispatch);
  }, []);

  return (
    <Provider store={store}>
      {children}
      <Suspense fallback={null}>
        <SessionExpiredDialog />
      </Suspense>
      <Toaster
        theme="dark"
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            color: 'var(--fg)',
          },
        }}
      />
    </Provider>
  );
}

