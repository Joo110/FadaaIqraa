import { http } from '@/shared/api';
import type { PagedQuery, PagedResult } from '@/shared/api';

import type { ContentSummary } from '@/modules/content/types/content.types';
import type { StationSummary } from '@/modules/stations/types/station.types';

import type {
  FavoriteItem,
  FavoriteListQuery,
  FavoriteState,
  FavoriteType,
  FollowingFeedQuery,
  FollowState,
  LibraryState,
  PersonFollowState,
  WatchItem,
  WatchLaterQuery,
  WatchLaterState,
  WatchProgress,
} from '../types/favorites.types';

export const favoritesService = {
  state(signal?: AbortSignal): Promise<LibraryState> {
    return http.get<LibraryState>('/me/library/state', { signal });
  },
  list(query: FavoriteListQuery, signal?: AbortSignal): Promise<PagedResult<FavoriteItem>> {
    return http.get<PagedResult<FavoriteItem>>('/me/favorites', { params: query, signal });
  },
  add(type: FavoriteType, targetId: string): Promise<FavoriteState> {
    return http.put<FavoriteState>(`/me/favorites/${type}/${targetId}`);
  },
  remove(type: FavoriteType, targetId: string): Promise<FavoriteState> {
    return http.delete<FavoriteState>(`/me/favorites/${type}/${targetId}`);
  },
  following(signal?: AbortSignal): Promise<StationSummary[]> {
    return http.get<StationSummary[]>('/me/following', { signal });
  },
  feed(query: FollowingFeedQuery, signal?: AbortSignal): Promise<PagedResult<ContentSummary>> {
    return http.get<PagedResult<ContentSummary>>('/me/following/feed', { params: query, signal });
  },
  follow(stationId: string): Promise<FollowState> {
    return http.put<FollowState>(`/me/following/${stationId}`);
  },
  unfollow(stationId: string): Promise<FollowState> {
    return http.delete<FollowState>(`/me/following/${stationId}`);
  },
  followPerson(personId: string): Promise<PersonFollowState> {
    return http.put<PersonFollowState>(`/me/people/${personId}`);
  },
  unfollowPerson(personId: string): Promise<PersonFollowState> {
    return http.delete<PersonFollowState>(`/me/people/${personId}`);
  },
  watchLater(query: WatchLaterQuery, signal?: AbortSignal): Promise<PagedResult<ContentSummary>> {
    return http.get<PagedResult<ContentSummary>>('/me/watch-later', { params: query, signal });
  },
  saveForLater(contentItemId: string): Promise<WatchLaterState> {
    return http.put<WatchLaterState>(`/me/watch-later/${contentItemId}`);
  },
  removeFromLater(contentItemId: string): Promise<WatchLaterState> {
    return http.delete<WatchLaterState>(`/me/watch-later/${contentItemId}`);
  },
};

export const watchService = {
  progress(contentItemId: string, signal?: AbortSignal): Promise<WatchProgress> {
    return http.get<WatchProgress>(`/me/progress/${contentItemId}`, { signal });
  },
  report(contentItemId: string, positionSeconds: number, durationSeconds: number): Promise<WatchProgress> {
    return http.put<WatchProgress>(`/me/progress/${contentItemId}`, { positionSeconds, durationSeconds });
  },
  seriesProgress(seriesId: string, signal?: AbortSignal): Promise<WatchProgress[]> {
    return http.get<WatchProgress[]>(`/me/series/${seriesId}/progress`, { signal });
  },
  continueWatching(limit?: number, signal?: AbortSignal): Promise<WatchItem[]> {
    return http.get<WatchItem[]>('/me/continue-watching', { params: { limit }, signal });
  },
  history(query: PagedQuery, signal?: AbortSignal): Promise<PagedResult<WatchItem>> {
    return http.get<PagedResult<WatchItem>>('/me/history', { params: query, signal });
  },
  removeFromHistory(contentItemId: string): Promise<void> {
    return http.delete(`/me/history/${contentItemId}`);
  },
  clearHistory(): Promise<void> {
    return http.delete('/me/history');
  },
};
