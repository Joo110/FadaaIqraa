import '@/i18n/config';

import type { QueryClient } from '@tanstack/react-query';
import { Suspense } from 'react';
import { RouterProvider } from 'react-router-dom';

import { SplashScreen } from '@/shared/components/SplashScreen';

import { AppProviders } from './providers/AppProviders';
import { router } from './router/router';

export interface AppProps {
  /** The cache the entry point filled with what was known before the first render; one is made when none is given. */
  queryClient?: QueryClient;
}

export function App({ queryClient }: AppProps) {
  return (
    <Suspense fallback={<SplashScreen />}>
      <AppProviders queryClient={queryClient}>
        <RouterProvider router={router} />
      </AppProviders>
    </Suspense>
  );
}
