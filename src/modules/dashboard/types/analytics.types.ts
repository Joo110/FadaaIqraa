import type { ContentStatus, ContentType } from '@/modules/content';

export interface AnalyticsQuery {
  /** First day of the period, `YYYY-MM-DD`. Without dates the API covers the last 30 days. */
  from?: string;
  to?: string;
}

export interface DayCount {
  day: string;
  count: number;
}

export interface AnalyticsTotals {
  members: number;
  /** Members who used the platform while signed in on at least one day of the period. */
  activeMembers: number;
  newMembers: number;
  videos: number;
  documentaries: number;
  channels: number;
  series: number;
  podcasts: number;
  /** Every view ever counted. */
  views: number;
  viewsInPeriod: number;
  /** Seconds the platform's own player reported as played in the period. */
  watchSeconds: number;
  liveNow: number;
  liveViewers: number;
}

export interface TopContent {
  id: string;
  title: string;
  slug: string;
  type: ContentType;
  status: ContentStatus;
  stationId: string;
  stationName: string;
  views: number;
  watchSeconds: number;
}

export interface TopStation {
  id: string;
  name: string;
  slug: string;
  followers: number;
  views: number;
}

export interface PlaceActivity {
  code: string;
  views: number;
  items: number;
  members: number;
}

export interface MediaPipeline {
  ready: number;
  processing: number;
  failed: number;
  openUploads: number;
  waitingJobs: number;
  failedJobs: number;
}

export interface ApplicationCounts {
  pending: number;
  underReview: number;
  approved: number;
  rejected: number;
  suspended: number;
  newInPeriod: number;
}

export interface Analytics {
  from: string;
  to: string;
  totals: AnalyticsTotals;
  viewsByDay: DayCount[];
  registrationsByDay: DayCount[];
  topContent: TopContent[];
  topStations: TopStation[];
  countries: PlaceActivity[];
  languages: PlaceActivity[];
  media: MediaPipeline;
  applications: ApplicationCounts;
  generatedAt: string;
}
