import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import { loginPathFor, useSession } from '@/modules/authentication';
import { stationKeys } from '@/modules/stations/hooks/useStations';
import type { StationDetails } from '@/modules/stations/types/station.types';
import { toApiError } from '@/shared/api';
import { useToast } from '@/shared/ui/Toast';

import { favoritesService, watchService } from '../services/favoritesService';
import type { FavoriteListQuery, FavoriteType, FollowingFeedQuery, LibraryState, WatchLaterQuery, WatchProgress } from '../types/favorites.types';

export const libraryKeys = {
  root: ['me', 'library'] as const,
  state: ['me', 'library', 'state'] as const,
  favorites: (query: FavoriteListQuery) => ['me', 'library', 'favorites', query] as const,
  following: ['me', 'library', 'following'] as const,
  feed: (query: FollowingFeedQuery) => ['me', 'library', 'feed', query] as const,
  watchLater: (query: WatchLaterQuery) => ['me', 'library', 'watch-later', query] as const,
  progress: (contentItemId: string) => ['me', 'library', 'progress', contentItemId] as const,
  seriesProgress: (seriesId: string) => ['me', 'library', 'series-progress', seriesId] as const,
  history: (page: number) => ['me', 'library', 'history', page] as const,
};

/** The personal sections of the home page are made of the same lists, so they are read again when a list changes. */
export const PERSONAL_SECTIONS_KEY = ['me', 'home', 'sections'] as const;

/** The first page of the member's library shows the first items of every list, so it follows their changes too. */
export const LIBRARY_OVERVIEW_KEY = ['me', 'library', 'overview'] as const;

const FIVE_MINUTES = 5 * 60_000;

const STATE_FIELDS: Record<FavoriteType, 'content' | 'podcasts' | 'episodes' | 'stations' | 'series'> = {
  Content: 'content',
  Podcast: 'podcasts',
  Episode: 'episodes',
  Station: 'stations',
  Series: 'series',
};

/** What the signed-in member saved and follows. Visitors have nothing, so nothing is requested for them. */
export function useLibraryState() {
  const { status } = useSession();

  return useQuery({
    queryKey: libraryKeys.state,
    queryFn: ({ signal }) => favoritesService.state(signal),
    enabled: status === 'authenticated',
    staleTime: FIVE_MINUTES,
  });
}

function withChange(
  state: LibraryState | undefined,
  field: keyof Omit<LibraryState, 'favoritesLimit' | 'watchLaterLimit'>,
  id: string,
  present: boolean,
): LibraryState | undefined {
  if (!state) {
    return state;
  }

  const without = (state[field] ?? []).filter((entry) => entry !== id);

  return { ...state, [field]: present ? [...without, id] : without };
}

/**
 * Sends a visitor to the sign-in page and brings them back to where they were. The answer says whether the visitor
 * was sent away, so the caller knows not to go on.
 */
export function useSignInFirst(): () => boolean {
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(() => {
    if (status === 'authenticated') {
      return false;
    }

    navigate(loginPathFor(location.pathname, location.search));

    return true;
  }, [status, navigate, location.pathname, location.search]);
}

export interface FavoriteControl {
  isFavorite: boolean;
  pending: boolean;
  toggle: () => void;
}

export function useFavorite(type: FavoriteType, targetId: string): FavoriteControl {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const { data } = useLibraryState();
  const field = STATE_FIELDS[type];
  const isFavorite = data?.[field]?.includes(targetId) ?? false;

  const mutation = useMutation({
    mutationFn: (next: boolean) => (next ? favoritesService.add(type, targetId) : favoritesService.remove(type, targetId)),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.state });

      const previous = queryClient.getQueryData<LibraryState>(libraryKeys.state);

      queryClient.setQueryData<LibraryState>(libraryKeys.state, (state) => withChange(state, field, targetId, next));

      return { previous };
    },
    onError: (error, _next, context) => {
      queryClient.setQueryData(libraryKeys.state, context?.previous);
      toast.apiError(toApiError(error));
    },
    onSuccess: (_state, next) => {
      toast.success(t(next ? 'library.saved' : 'library.removed'));
      void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'favorites'] });
      void queryClient.invalidateQueries({ queryKey: LIBRARY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: PERSONAL_SECTIONS_KEY });
    },
  });

  const toggle = useCallback(() => {
    if (!signInFirst() && !mutation.isPending) {
      mutation.mutate(!isFavorite);
    }
  }, [signInFirst, mutation, isFavorite]);

  return { isFavorite, pending: mutation.isPending, toggle };
}

export interface FollowControl {
  isFollowing: boolean;
  pending: boolean;
  toggle: () => void;
}

export function useFollow(stationId: string, slug?: string): FollowControl {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const { data } = useLibraryState();
  const isFollowing = data?.following.includes(stationId) ?? false;

  const mutation = useMutation({
    mutationFn: (next: boolean) => (next ? favoritesService.follow(stationId) : favoritesService.unfollow(stationId)),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.state });

      const previous = queryClient.getQueryData<LibraryState>(libraryKeys.state);

      queryClient.setQueryData<LibraryState>(libraryKeys.state, (state) => withChange(state, 'following', stationId, next));

      return { previous };
    },
    onError: (error, _next, context) => {
      queryClient.setQueryData(libraryKeys.state, context?.previous);
      toast.apiError(toApiError(error));
    },
    onSuccess: (state) => {
      toast.success(t(state.isFollowing ? 'library.followed' : 'library.unfollowed'));

      if (slug) {
        queryClient.setQueryData<StationDetails>(stationKeys.detail(slug), (station) => (station ? { ...station, followersCount: state.followersCount } : station));
      }

      void queryClient.invalidateQueries({ queryKey: libraryKeys.following });
      void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'feed'] });
      void queryClient.invalidateQueries({ queryKey: LIBRARY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: PERSONAL_SECTIONS_KEY });
    },
  });

  const toggle = useCallback(() => {
    if (!signInFirst() && !mutation.isPending) {
      mutation.mutate(!isFollowing);
    }
  }, [signInFirst, mutation, isFollowing]);

  return { isFollowing, pending: mutation.isPending, toggle };
}

/**
 * Whether the member follows a scholar or a presenter, and the switch for it. `onChange` receives the new number of
 * followers, so the page of the profile can show it without asking again.
 */
export function usePersonFollow(personId: string, onChange?: (followerCount: number) => void): FollowControl {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const { data } = useLibraryState();
  const isFollowing = data?.people?.includes(personId) ?? false;

  const mutation = useMutation({
    mutationFn: (next: boolean) => (next ? favoritesService.followPerson(personId) : favoritesService.unfollowPerson(personId)),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.state });

      const previous = queryClient.getQueryData<LibraryState>(libraryKeys.state);

      queryClient.setQueryData<LibraryState>(libraryKeys.state, (state) => withChange(state, 'people', personId, next));

      return { previous };
    },
    onError: (error, _next, context) => {
      queryClient.setQueryData(libraryKeys.state, context?.previous);
      toast.apiError(toApiError(error));
    },
    onSuccess: (state) => {
      toast.success(t(state.isFollowing ? 'library.followedPerson' : 'library.unfollowedPerson'));
      onChange?.(state.followerCount);
      void queryClient.invalidateQueries({ queryKey: ['me', 'people'] });
      void queryClient.invalidateQueries({ queryKey: LIBRARY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: PERSONAL_SECTIONS_KEY });
    },
  });

  const toggle = useCallback(() => {
    if (!signInFirst() && !mutation.isPending) {
      mutation.mutate(!isFollowing);
    }
  }, [signInFirst, mutation, isFollowing]);

  return { isFollowing, pending: mutation.isPending, toggle };
}

export interface WatchLaterControl {
  isSaved: boolean;
  pending: boolean;
  toggle: () => void;
}

/** Whether the member saved an item to watch later, and the switch for it. A visitor is sent to sign in first. */
export function useWatchLater(contentItemId: string): WatchLaterControl {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const { data } = useLibraryState();
  const isSaved = data?.watchLater?.includes(contentItemId) ?? false;

  const mutation = useMutation({
    mutationFn: (next: boolean) => (next ? favoritesService.saveForLater(contentItemId) : favoritesService.removeFromLater(contentItemId)),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.state });

      const previous = queryClient.getQueryData<LibraryState>(libraryKeys.state);

      queryClient.setQueryData<LibraryState>(libraryKeys.state, (state) => withChange(state, 'watchLater', contentItemId, next));

      return { previous };
    },
    onError: (error, _next, context) => {
      queryClient.setQueryData(libraryKeys.state, context?.previous);
      toast.apiError(toApiError(error));
    },
    onSuccess: (_state, next) => {
      toast.success(t(next ? 'library.savedForLater' : 'library.removedFromLater'));
      void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'watch-later'] });
      void queryClient.invalidateQueries({ queryKey: LIBRARY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: PERSONAL_SECTIONS_KEY });
    },
  });

  const toggle = useCallback(() => {
    if (!signInFirst() && !mutation.isPending) {
      mutation.mutate(!isSaved);
    }
  }, [signInFirst, mutation, isSaved]);

  return { isSaved, pending: mutation.isPending, toggle };
}

export function useWatchLaterList(query: WatchLaterQuery) {
  return useQuery({
    queryKey: libraryKeys.watchLater(query),
    queryFn: ({ signal }) => favoritesService.watchLater(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useFavorites(query: FavoriteListQuery) {
  return useQuery({
    queryKey: libraryKeys.favorites(query),
    queryFn: ({ signal }) => favoritesService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useFollowing() {
  return useQuery({
    queryKey: libraryKeys.following,
    queryFn: ({ signal }) => favoritesService.following(signal),
  });
}

export function useFollowingFeed(query: FollowingFeedQuery) {
  return useQuery({
    queryKey: libraryKeys.feed(query),
    queryFn: ({ signal }) => favoritesService.feed(query, signal),
    placeholderData: keepPreviousData,
  });
}

/** How many items of each kind the member saved, for the profile and the tabs of the favorites page. */
export function useLibraryCounts() {
  const { data } = useLibraryState();

  return useMemo(
    () => ({
      favorites: data ? data.content.length + data.podcasts.length + data.episodes.length + data.stations.length + (data.series?.length ?? 0) : 0,
      following: data?.following.length ?? 0,
      watchLater: data?.watchLater?.length ?? 0,
    }),
    [data],
  );
}

/* Watching: where the member stopped, and what they watched. */

const HISTORY_PAGE_SIZE = 24;

/**
 * Where the signed-in member stopped in an item. It is asked for once when the item opens; from then on the player
 * itself knows better, and what it reports is written over the answer so that coming back to the page resumes from
 * the newest position without asking again.
 */
export function useWatchProgress(contentItemId: string | undefined, enabled = true) {
  const { status } = useSession();

  return useQuery({
    queryKey: libraryKeys.progress(contentItemId ?? ''),
    queryFn: ({ signal }) => watchService.progress(contentItemId ?? '', signal),
    enabled: enabled && status === 'authenticated' && Boolean(contentItemId),
    staleTime: Infinity,
    gcTime: FIVE_MINUTES,
    retry: false,
  });
}

/**
 * Gives the player a way to say how far the member is. A visitor has no history, so nothing is sent for them. A
 * report that fails is dropped without a word: the next one, a few seconds later, carries the newer position anyway.
 */
export function useProgressReporter(contentItemId: string | undefined): ((positionSeconds: number, durationSeconds: number) => void) | undefined {
  const { status } = useSession();
  const queryClient = useQueryClient();

  const report = useCallback(
    (positionSeconds: number, durationSeconds: number) => {
      if (!contentItemId) {
        return;
      }

      void watchService
        .report(contentItemId, positionSeconds, durationSeconds)
        .then((progress) => {
          queryClient.setQueryData<WatchProgress>(libraryKeys.progress(contentItemId), progress);
          // The lists made of what was watched are read again the next time they are shown, not while the video plays.
          void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'history'], refetchType: 'none' });
          void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'series-progress'], refetchType: 'none' });
          void queryClient.invalidateQueries({ queryKey: LIBRARY_OVERVIEW_KEY, refetchType: 'none' });
          void queryClient.invalidateQueries({ queryKey: PERSONAL_SECTIONS_KEY, refetchType: 'none' });
        })
        .catch(() => undefined);
    },
    [contentItemId, queryClient],
  );

  return status === 'authenticated' && contentItemId ? report : undefined;
}

/** How far the member is in each episode of a series they started, most recently watched first. */
export function useSeriesProgress(seriesId: string | undefined) {
  const { status } = useSession();

  return useQuery({
    queryKey: libraryKeys.seriesProgress(seriesId ?? ''),
    queryFn: ({ signal }) => watchService.seriesProgress(seriesId ?? '', signal),
    enabled: status === 'authenticated' && Boolean(seriesId),
  });
}

export function useWatchHistory(page: number) {
  return useQuery({
    queryKey: libraryKeys.history(page),
    queryFn: ({ signal }) => watchService.history({ page, pageSize: HISTORY_PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  });
}

/** Takes one item out of the viewing history, or all of them when no item is named. */
export function useForgetWatched() {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (contentItemId: string | null) => (contentItemId ? watchService.removeFromHistory(contentItemId) : watchService.clearHistory()),
    onError: (error) => toast.apiError(toApiError(error)),
    onSuccess: (_nothing, contentItemId) => {
      toast.success(t(contentItemId ? 'library.historyRemoved' : 'library.historyCleared'));

      if (contentItemId) {
        queryClient.removeQueries({ queryKey: libraryKeys.progress(contentItemId) });
      } else {
        queryClient.removeQueries({ queryKey: ['me', 'library', 'progress'] });
      }

      void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'history'] });
      void queryClient.invalidateQueries({ queryKey: ['me', 'library', 'series-progress'] });
      void queryClient.invalidateQueries({ queryKey: LIBRARY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: PERSONAL_SECTIONS_KEY });
    },
  });
}
