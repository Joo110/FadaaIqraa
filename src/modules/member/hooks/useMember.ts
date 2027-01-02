import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/modules/authentication';
import { LIBRARY_OVERVIEW_KEY, PERSONAL_SECTIONS_KEY } from '@/modules/favorites/hooks/useLibrary';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useToast } from '@/shared/ui/Toast';

import { memberService } from '../services/memberService';
import type { MemberPreferences, NotificationPreferences, Playlist, RecommendationPreferences } from '../types/member.types';

export const PLAYLIST_PAGE_SIZE = 24;

export const memberKeys = {
  overview: LIBRARY_OVERVIEW_KEY,
  playlists: ['me', 'playlists'] as const,
  playlistList: ['me', 'playlists', 'list'] as const,
  /** The playlists with a mark on the ones that hold one item. */
  playlistsFor: (contentItemId: string) => ['me', 'playlists', 'for', contentItemId] as const,
  playlist: (id: string) => ['me', 'playlists', 'detail', id] as const,
  playlistPage: (id: string, page: number) => ['me', 'playlists', 'detail', id, page] as const,
  preferences: ['me', 'preferences'] as const,
  recommendations: ['me', 'recommendations'] as const,
  recommendationList: (limit: number, country: string | null) => ['me', 'recommendations', limit, country] as const,
};

/** How much the member keeps of everything, and the first items of each list. */
export function useLibraryOverview() {
  return useQuery({
    queryKey: memberKeys.overview,
    queryFn: ({ signal }) => memberService.library(signal),
  });
}

export function usePlaylists() {
  return useQuery({
    queryKey: memberKeys.playlistList,
    queryFn: ({ signal }) => memberService.playlists(undefined, signal),
  });
}

/** The member's playlists, each saying whether it holds the item. Asked for when the dialog of the item opens. */
export function usePlaylistsFor(contentItemId: string, enabled: boolean) {
  const { status } = useSession();

  return useQuery({
    queryKey: memberKeys.playlistsFor(contentItemId),
    queryFn: ({ signal }) => memberService.playlists(contentItemId, signal),
    enabled: enabled && status === 'authenticated',
  });
}

export function usePlaylist(id: string, page: number) {
  return useQuery({
    queryKey: memberKeys.playlistPage(id, page),
    queryFn: ({ signal }) => memberService.playlist(id, { page, pageSize: PLAYLIST_PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  });
}

/** Creates a playlist; with an item, the item becomes its first entry. */
export function useCreatePlaylist() {
  const { t } = useTranslation('common');

  return useApiMutation<Playlist, { name: string; contentItemId?: string }>({
    mutationFn: ({ name, contentItemId }) => memberService.createPlaylist(name, contentItemId),
    invalidate: [memberKeys.playlists, memberKeys.overview],
    successMessage: t('playlists.created'),
  });
}

export function useRenamePlaylist(id: string) {
  const { t } = useTranslation('common');

  return useApiMutation<Playlist, string>({
    mutationFn: (name) => memberService.renamePlaylist(id, name),
    invalidate: [memberKeys.playlists, memberKeys.overview],
    successMessage: t('playlists.renamed'),
  });
}

export function useDeletePlaylist() {
  const { t } = useTranslation('common');

  return useApiMutation<void, string>({
    mutationFn: (id) => memberService.deletePlaylist(id),
    invalidate: [memberKeys.playlists, memberKeys.overview],
    deleted: (id) => [memberKeys.playlist(id)],
    successMessage: t('playlists.deleted'),
  });
}

/**
 * Puts an item into a playlist or takes it out. The answer describes the playlist as it is now, so the list in the
 * dialog is corrected at once and everything else that shows playlists is read again.
 */
export function usePlaylistMembership(contentItemId: string) {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();

  return useApiMutation<Playlist, { playlistId: string; add: boolean }>({
    mutationFn: ({ playlistId, add }) => (add ? memberService.addToPlaylist(playlistId, contentItemId) : memberService.removeFromPlaylist(playlistId, contentItemId)),
    onSuccess: (updated, { add }) => {
      queryClient.setQueryData<Playlist[]>(memberKeys.playlistsFor(contentItemId), (lists) => lists?.map((list) => (list.id === updated.id ? updated : list)));
      void queryClient.invalidateQueries({ queryKey: memberKeys.playlistList });
      void queryClient.invalidateQueries({ queryKey: memberKeys.playlist(updated.id) });
      void queryClient.invalidateQueries({ queryKey: memberKeys.overview });
      toast.success(t(add ? 'playlists.added' : 'playlists.removed', { name: updated.name }));
    },
  });
}

/** Takes an item out of the playlist that is open, or moves it to another place in it. */
export function usePlaylistItems(playlistId: string) {
  const { t } = useTranslation('common');
  const invalidate = [memberKeys.playlists, memberKeys.overview] as const;

  const remove = useApiMutation<Playlist, string>({
    mutationFn: (contentItemId) => memberService.removeFromPlaylist(playlistId, contentItemId),
    invalidate,
    successMessage: t('playlists.itemRemoved'),
  });

  const move = useApiMutation<Playlist, { contentItemId: string; position: number }>({
    mutationFn: ({ contentItemId, position }) => memberService.movePlaylistItem(playlistId, contentItemId, position),
    invalidate: [memberKeys.playlist(playlistId), memberKeys.playlistList],
  });

  return { remove, move };
}

export function usePreferences() {
  return useQuery({
    queryKey: memberKeys.preferences,
    queryFn: ({ signal }) => memberService.preferences(signal),
  });
}

/** Saves what recommendations take into account. What is recommended changes with it, so those lists are read again. */
export function useSaveRecommendationPreferences() {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();

  return useApiMutation<MemberPreferences, RecommendationPreferences>({
    mutationFn: (request) => memberService.saveRecommendationPreferences(request),
    invalidate: [memberKeys.recommendations, PERSONAL_SECTIONS_KEY],
    successMessage: t('feedback.saved'),
    onSuccess: (saved) => queryClient.setQueryData(memberKeys.preferences, saved),
  });
}

export function useSaveNotificationPreferences() {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();

  return useApiMutation<MemberPreferences, NotificationPreferences>({
    mutationFn: (request) => memberService.saveNotificationPreferences(request),
    successMessage: t('feedback.saved'),
    onSuccess: (saved) => queryClient.setQueryData(memberKeys.preferences, saved),
  });
}

/** What the rules recommend to the member, each item with the rule that chose it. */
export function useRecommendations(limit: number, country: string | null, enabled = true) {
  const { status } = useSession();

  return useQuery({
    queryKey: memberKeys.recommendationList(limit, country),
    queryFn: ({ signal }) => memberService.recommendations(limit, country, signal),
    enabled: enabled && status === 'authenticated',
    staleTime: 60_000,
  });
}
