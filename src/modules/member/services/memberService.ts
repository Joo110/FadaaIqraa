import { http } from '@/shared/api';
import type { PagedQuery } from '@/shared/api';

import type { LibraryOverview, MemberPreferences, NotificationPreferences, Playlist, PlaylistDetails, Recommendation, RecommendationPreferences } from '../types/member.types';

export const memberService = {
  library(signal?: AbortSignal): Promise<LibraryOverview> {
    return http.get<LibraryOverview>('/me/library', { signal });
  },
  /** The member's playlists. With an item, each list says whether it holds it. */
  playlists(contentItemId?: string, signal?: AbortSignal): Promise<Playlist[]> {
    return http.get<Playlist[]>('/me/playlists', { params: { contentItemId }, signal });
  },
  playlist(id: string, query: PagedQuery, signal?: AbortSignal): Promise<PlaylistDetails> {
    return http.get<PlaylistDetails>(`/me/playlists/${id}`, { params: query, signal });
  },
  /** Creates a playlist, with its first item when one is given. */
  createPlaylist(name: string, contentItemId?: string): Promise<Playlist> {
    return http.post<Playlist>('/me/playlists', { name, contentItemId: contentItemId ?? null });
  },
  renamePlaylist(id: string, name: string): Promise<Playlist> {
    return http.put<Playlist>(`/me/playlists/${id}`, { name });
  },
  deletePlaylist(id: string): Promise<void> {
    return http.delete(`/me/playlists/${id}`);
  },
  addToPlaylist(id: string, contentItemId: string): Promise<Playlist> {
    return http.put<Playlist>(`/me/playlists/${id}/items/${contentItemId}`);
  },
  removeFromPlaylist(id: string, contentItemId: string): Promise<Playlist> {
    return http.delete<Playlist>(`/me/playlists/${id}/items/${contentItemId}`);
  },
  /** Moves an item to a place in its playlist; 1 is the top. */
  movePlaylistItem(id: string, contentItemId: string, position: number): Promise<Playlist> {
    return http.put<Playlist>(`/me/playlists/${id}/items/${contentItemId}/position`, { position });
  },
  preferences(signal?: AbortSignal): Promise<MemberPreferences> {
    return http.get<MemberPreferences>('/me/preferences', { signal });
  },
  saveRecommendationPreferences(request: RecommendationPreferences): Promise<MemberPreferences> {
    return http.put<MemberPreferences>('/me/preferences/recommendations', request);
  },
  saveNotificationPreferences(request: NotificationPreferences): Promise<MemberPreferences> {
    return http.put<MemberPreferences>('/me/preferences/notifications', request);
  },
  recommendations(limit: number, country: string | null, signal?: AbortSignal): Promise<Recommendation[]> {
    return http.get<Recommendation[]>('/me/recommendations', { params: { limit, country: country ?? undefined }, signal });
  },
};
