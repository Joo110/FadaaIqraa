import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { bootstrapSession, clearPrivateQueries, refreshSession, sessionStore, useSession, watchSessionCopies } from '@/modules/authentication';
import { configureAuthHandlers } from '@/shared/api';
import { useToast } from '@/shared/ui/Toast';

export function SessionBootstrap() {
  const { t } = useTranslation();
  const { expired } = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    configureAuthHandlers({ refresh: refreshSession, onSessionExpired: () => sessionStore.expire() });
    const stopWatching = watchSessionCopies();
    void bootstrapSession();

    return () => {
      stopWatching();
      configureAuthHandlers(null);
    };
  }, []);

  useEffect(() => {
    if (expired) {
      toast.info(t('errors.session_expired'));
      clearPrivateQueries(queryClient);
      sessionStore.acknowledgeExpiry();
    }
  }, [expired, queryClient, toast, t]);

  return null;
}
