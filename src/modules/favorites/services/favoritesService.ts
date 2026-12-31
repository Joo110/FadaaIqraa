import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type { ContentSummary } from '@/modules/content/types/content.types';
import type { StationSummary } from '@/modules/stations/types/station.types';

import type { FavoriteItem, FavoriteListQuery, FavoriteState, FavoriteType, FollowingFeedQuery, FollowState, LibraryState } from '../types/favorites.types';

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
};
