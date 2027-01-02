import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';

import { dashboardService } from '../services/dashboardService';
import type { AnalyticsQuery } from '../types/analytics.types';
import type { ActivityLogQuery } from '../types/dashboard.types';

export const dashboardKeys = {
  root: ['admin', 'dashboard'] as const,
  statistics: ['admin', 'dashboard', 'statistics'] as const,
  recent: (limit: number) => ['admin', 'dashboard', 'recent', limit] as const,
  activity: (query: ActivityLogQuery) => ['admin', 'dashboard', 'activity', query] as const,
  analytics: (query: AnalyticsQuery) => ['admin', 'dashboard', 'analytics', query] as const,
};

export function useDashboardStatistics() {
  const permissions = usePermissions();

  return useQuery({
    queryKey: dashboardKeys.statistics,
    queryFn: ({ signal }) => dashboardService.statistics(signal),
    enabled: permissions.has(PERMISSIONS.dashboardView),
    staleTime: 30_000,
  });
}

export function useRecentContent(limit = 8) {
  return useQuery({
    queryKey: dashboardKeys.recent(limit),
    queryFn: ({ signal }) => dashboardService.recentContent(limit, signal),
    staleTime: 30_000,
  });
}

export function useActivityLog(query: ActivityLogQuery) {
  return useQuery({
    queryKey: dashboardKeys.activity(query),
    queryFn: ({ signal }) => dashboardService.activity(query, signal),
    placeholderData: keepPreviousData,
  });
}

/** The reports of a period. The answer of the last period stays on screen while the next one is on its way. */
export function useAnalytics(query: AnalyticsQuery) {
  return useQuery({
    queryKey: dashboardKeys.analytics(query),
    queryFn: ({ signal }) => dashboardService.analytics(query, signal),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
