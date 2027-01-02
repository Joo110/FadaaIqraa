import type { ContentStatus, ContentType } from '@/modules/content';
import type { PagedQuery } from '@/shared/api';

export interface DashboardStatistics {
  users: { total: number; active: number; newLast30Days: number };
  stations: { total: number; visible: number; live: number };
  content: {
    total: number;
    draft: number;
    inReview: number;
    /** Items a reviewer approved that wait to be published. An API from before the editorial workflow does not send it. */
    approved?: number;
    published: number;
    archived: number;
    totalViews: number;
    byType: Array<{ type: ContentType; count: number }>;
  };
  learning: {
    academies: number;
    courses: number;
    publishedCourses: number;
    lessons: number;
    activeEnrollments: number;
    completedEnrollments: number;
  };
  questions: { total: number; pending: number; underReview: number; answered: number; published: number; rejected: number };
  generatedAt: string;
}

export interface RecentContent {
  id: string;
  title: string;
  type: ContentType;
  status: ContentStatus;
  stationName: string;
  languageCode: string;
  stationNameAr: string;
  createdAt: string;
  publishedAt: string | null;
}

export interface ActivityLogQuery extends PagedQuery {
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
}

export interface ActivityLogEntry {
  id: string;
  userId: string | null;
  userName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  description: string;
  occurredAt: string;
}
