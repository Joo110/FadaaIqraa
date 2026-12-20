import '@/i18n/config';

import { Suspense } from 'react';
import { RouterProvider } from 'react-router-dom';

import { SplashScreen } from '@/shared/components/SplashScreen';

import { AppProviders } from './providers/AppProviders';
import { router } from './router/router';

export function App() {
  return (
    <Suspense fallback={<SplashScreen />}>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </Suspense>
  );
}
