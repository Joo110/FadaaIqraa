import type { PagedQuery } from '@/shared/api';
import type { CategoryTranslation } from '@/shared/types/translations';

/** Where the picture of a broadcast comes from: the camera of the studio page, or a stream kept somewhere else. */
export type BroadcastSource = 'Camera' | 'External';
export type BroadcastStatus = 'Scheduled' | 'Live' | 'Ended';
/** What an external address was recognised as. */
export type ExternalProvider = 'Hls' | 'YouTube' | 'Vimeo' | 'File';
export type BroadcastListState = 'Live' | 'Upcoming' | 'Previous';

export const BROADCAST_SOURCES: readonly BroadcastSource[] = ['Camera', 'External'];
export const BROADCAST_STATUSES: readonly BroadcastStatus[] = ['Scheduled', 'Live', 'Ended'];

export function isBroadcastStatus(value: string): value is BroadcastStatus {
  return (BROADCAST_STATUSES as readonly string[]).includes(value);
}

export function isBroadcastSource(value: string): value is BroadcastSource {
  return (BROADCAST_SOURCES as readonly string[]).includes(value);
}

export interface LiveBroadcast {
  id: string;
  slug: string;
  /** In the language of the request, or the closest language that has one. */
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  source: BroadcastSource;
  status: BroadcastStatus;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  /** The external stream. Visitors receive it once the broadcast has started. */
  externalUrl: string | null;
  provider: ExternalProvider | null;
  /** The stream of a camera broadcast that is on air, relative to the base address of the API. */
  streamPath: string | null;
  /** The recording of a camera broadcast that has ended. */
  recordingUrl: string | null;
  recordingDurationSeconds: number | null;
  /** The podcast episode the recording became, once that episode is public. */
  episodeSlug: string | null;
  viewers: number;
  /** Whether viewers may comment on this broadcast. */
  chatEnabled: boolean;
  countryCode?: string | null;
}

export interface AdminLiveBroadcast extends LiveBroadcast {
  titleAr: string;
  descriptionAr: string | null;
  isPublished: boolean;
  recordingEnabled: boolean;
  recordingSizeBytes: number;
  episodeId: string | null;
  /** The podcast of that episode, so the dashboard can open the page where the episode is completed. */
  episodePodcastId: string | null;
  peakViewers: number;
  /** True while the studio is sending. */
  hasSignal: boolean;
  createdAt: string;
  updatedAt: string | null;
  translations: CategoryTranslation[];
}

/** What a watch page asks for every few seconds. */
export interface LiveState {
  id: string;
  status: BroadcastStatus;
  source: BroadcastSource;
  hasSignal: boolean;
  viewers: number;
  /** How long the API asks a watch page to wait before it asks again: longer the more people watch. */
  pollSeconds?: number;
  updatedAt: string | null;
}

export interface LiveBroadcastListQuery extends PagedQuery {
  state?: BroadcastListState;
  search?: string;
  category?: string;
  categoryId?: string;
  country?: string;
}

export interface AdminLiveBroadcastListQuery extends PagedQuery {
  status?: BroadcastStatus;
  source?: BroadcastSource;
  search?: string;
  categoryId?: string;
  country?: string;
}

export interface SaveLiveBroadcastRequest {
  titleAr: string;
  slug: string | null;
  descriptionAr: string | null;
  thumbnailUrl: string | null;
  categoryId: string | null;
  source: BroadcastSource;
  externalUrl: string | null;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  recordingEnabled: boolean;
  chatEnabled: boolean;
  translations: CategoryTranslation[];
  countryCode?: string | null;
}

/** What the API hands the studio when a camera broadcast starts or resumes. */
export interface LiveSession {
  sessionId: string;
  maxFragmentBytes: number;
  startedAt: string | null;
  isRecorded: boolean;
  /** After this long without a part the API ends the broadcast: parts that wait longer are not worth keeping. */
  ingestTimeoutSeconds?: number;
}

/** How the broadcast is doing, as the API sees it: answered to every part the studio sends. */
export interface LiveMonitor {
  status: BroadcastStatus;
  hasSignal: boolean;
  viewers: number;
  peakViewers: number;
  segments: number;
  streamedSeconds: number;
  receivedBytes: number;
  startedAt: string | null;
  lastReceivedAt: string | null;
}
