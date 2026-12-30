import { apiConfig, http, httpClient } from '@/shared/api';
import type { ApiEnvelope, PagedResult } from '@/shared/api';
import type { AdminEpisode } from '@/modules/podcasts/types/podcast.types';

import type {
  AdminLiveBroadcast,
  AdminLiveBroadcastListQuery,
  BroadcastSource,
  BroadcastStatus,
  LiveBroadcast,
  LiveBroadcastListQuery,
  LiveMonitor,
  LiveSession,
  LiveState,
  SaveLiveBroadcastRequest,
} from '../types/live.types';

const VIEWER_KEY = 'fadaa-iqraa.viewer';
/** A part of the stream is a second or two of video; a request that takes longer than this is tried again. */
const PART_TIMEOUT_MS = 20_000;

let memoryViewer: string | null = null;

/**
 * A random name for this tab, so the API can count how many people watch a broadcast. It says nothing about the
 * person, is not sent anywhere else, and is forgotten when the tab is closed.
 */
export function viewerId(): string {
  const create = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');

  try {
    const stored = window.sessionStorage.getItem(VIEWER_KEY);

    if (stored) {
      return stored;
    }

    const created = create();

    window.sessionStorage.setItem(VIEWER_KEY, created);

    return created;
  } catch {
    // Storage can be switched off; the name then lives as long as the page.
    memoryViewer ??= create();

    return memoryViewer;
  }
}

/** The full address of the stream of a camera broadcast, with the name of this viewer. */
export function liveStreamUrl(streamPath: string): string {
  return `${apiConfig.baseUrl}${streamPath}?v=${viewerId()}`;
}

export const liveService = {
  list(query: LiveBroadcastListQuery, signal?: AbortSignal): Promise<PagedResult<LiveBroadcast>> {
    return http.get<PagedResult<LiveBroadcast>>('/live-broadcasts', { params: query, signal });
  },
  get(slug: string, signal?: AbortSignal): Promise<LiveBroadcast> {
    return http.get<LiveBroadcast>(`/live-broadcasts/${encodeURIComponent(slug)}`, { signal });
  },
  state(id: string, signal?: AbortSignal): Promise<LiveState> {
    return http.get<LiveState>(`/live-broadcasts/${id}/state`, { params: { v: viewerId() }, signal });
  },
};

export const adminLiveService = {
  list(query: AdminLiveBroadcastListQuery, signal?: AbortSignal): Promise<PagedResult<AdminLiveBroadcast>> {
    return http.get<PagedResult<AdminLiveBroadcast>>('/admin/live-broadcasts', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminLiveBroadcast> {
    return http.get<AdminLiveBroadcast>(`/admin/live-broadcasts/${id}`, { signal });
  },
  create(request: SaveLiveBroadcastRequest): Promise<AdminLiveBroadcast> {
    return http.post<AdminLiveBroadcast>('/admin/live-broadcasts', request);
  },
  update(id: string, request: SaveLiveBroadcastRequest): Promise<AdminLiveBroadcast> {
    return http.put<AdminLiveBroadcast>(`/admin/live-broadcasts/${id}`, request);
  },
  setPublished(id: string, published: boolean): Promise<AdminLiveBroadcast> {
    return http.post<AdminLiveBroadcast>(`/admin/live-broadcasts/${id}/${published ? 'publish' : 'unpublish'}`);
  },
  /** External broadcasts only: a camera broadcast starts and stops from the studio. */
  setStatus(id: string, status: BroadcastStatus): Promise<AdminLiveBroadcast> {
    return http.put<AdminLiveBroadcast>(`/admin/live-broadcasts/${id}/status`, { status });
  },
  switchSource(id: string, source: BroadcastSource, externalUrl: string | null): Promise<AdminLiveBroadcast> {
    return http.put<AdminLiveBroadcast>(`/admin/live-broadcasts/${id}/source`, { source, externalUrl });
  },
  /** Puts a camera broadcast on air, or resumes it after an interruption when `sessionId` names the session it had. */
  start(id: string, sessionId: string | null, takeOver = false): Promise<LiveSession> {
    return http.post<LiveSession>(`/admin/live-broadcasts/${id}/start`, { sessionId, takeOver });
  },
  /** Sends the next recorded part of the stream. Parts are numbered from 1 within a session. */
  async sendPart(id: string, sessionId: string, sequence: number, part: Blob, signal?: AbortSignal): Promise<LiveMonitor> {
    const response = await httpClient.post<ApiEnvelope<LiveMonitor>>(`/admin/live-broadcasts/${id}/segments`, part, {
      params: { session: sessionId, sequence },
      headers: { 'Content-Type': 'application/octet-stream' },
      timeout: PART_TIMEOUT_MS,
      signal,
    });

    return response.data.data;
  },
  stop(id: string): Promise<AdminLiveBroadcast> {
    return http.post<AdminLiveBroadcast>(`/admin/live-broadcasts/${id}/stop`);
  },
  monitor(id: string, signal?: AbortSignal): Promise<LiveMonitor> {
    return http.get<LiveMonitor>(`/admin/live-broadcasts/${id}/monitor`, { signal });
  },
  /** Turns the recording of an ended broadcast into a draft episode of a podcast. */
  convert(id: string, podcastId: string): Promise<AdminEpisode> {
    return http.post<AdminEpisode>(`/admin/live-broadcasts/${id}/episode`, { podcastId });
  },
  async deleteRecording(id: string): Promise<void> {
    await httpClient.delete(`/admin/live-broadcasts/${id}/recording`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/live-broadcasts/${id}`);
  },
};
