import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { i18n, syncLanguagesWithServer } from '@/i18n/config';
import { BrandTheme } from '@/modules/platform/components/BrandTheme';
import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { createQueryClient } from '@/shared/api';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { ToastProvider } from '@/shared/ui/Toast';

import { SessionBootstrap } from './SessionBootstrap';

export interface AppProvidersProps {
  children: ReactNode;
  queryClient?: QueryClient;
}

/**
 * Keeps the language of the interface and the data from the API in step:
 * the languages registered on the server are merged into the selector, and every query is fetched again when the
 * language changes, because the API answers in the language it is asked in.
 */
function LanguageSync() {
  const queryClient = useQueryClient();
  const { data } = usePublicSettings();

  useEffect(() => {
    if (data) {
      syncLanguagesWithServer(data.supportedLanguages);
    }
  }, [data]);

  useEffect(() => {
    const refetch = () => {
      void queryClient.invalidateQueries();
    };

    i18n.on('languageChanged', refetch);

    return () => {
      i18n.off('languageChanged', refetch);
    };
  }, [queryClient]);

  return null;
}

export function AppProviders({ children, queryClient }: AppProvidersProps) {
  const [client] = useState(() => queryClient ?? createQueryClient());

  return (
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <SessionBootstrap />
          <LanguageSync />
          <BrandTheme />
          {children}
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
