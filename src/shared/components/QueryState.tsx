import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/shared/api';
import { EmptyState, ErrorState, PageLoader } from '@/shared/ui/States';

import { NotFoundScreen } from './StatusScreen';

export interface QueryStateProps<T> {
  query: UseQueryResult<T, unknown>;
  tone?: 'light' | 'dark';
  detail?: boolean;
  skeleton?: ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
}

export function QueryState<T>({ query, tone = 'light', detail = false, skeleton, isEmpty, empty, children }: QueryStateProps<T>) {
  const { t } = useTranslation();

  if (query.isPending) {
    return <>{skeleton ?? <PageLoader tone={tone} />}</>;
  }

  if (query.isError) {
    if (detail && toApiError(query.error).status === 404) {
      return <NotFoundScreen />;
    }

    const failure = <ErrorState error={query.error} tone={tone} onRetry={() => void query.refetch()} />;

    return detail ? <div className="container-page py-16">{failure}</div> : failure;
  }

  if (isEmpty?.(query.data)) {
    return <>{empty ?? <EmptyState tone={tone} title={t('state.empty')} />}</>;
  }

  return <>{children(query.data)}</>;
}
