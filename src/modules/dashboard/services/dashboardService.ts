import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type { Analytics, AnalyticsQuery } from '../types/analytics.types';
import type { ActivityLogEntry, ActivityLogQuery, DashboardStatistics, RecentContent } from '../types/dashboard.types';

export const dashboardService = {
  statistics(signal?: AbortSignal): Promise<DashboardStatistics> {
    return http.get<DashboardStatistics>('/admin/dashboard/statistics', { signal });
  },
  recentContent(limit: number, signal?: AbortSignal): Promise<RecentContent[]> {
    return http.get<RecentContent[]>('/admin/dashboard/recent-content', { params: { limit }, signal });
  },
  analytics(query: AnalyticsQuery, signal?: AbortSignal): Promise<Analytics> {
    return http.get<Analytics>('/admin/dashboard/analytics', { params: query, signal });
  },
  activity(query: ActivityLogQuery, signal?: AbortSignal): Promise<PagedResult<ActivityLogEntry>> {
    return http.get<PagedResult<ActivityLogEntry>>('/admin/dashboard/activity', { params: query, signal });
  },
};
