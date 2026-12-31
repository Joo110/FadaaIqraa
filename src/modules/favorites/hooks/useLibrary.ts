import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import { loginPathFor, useSession } from '@/modules/authentication';
import { stationKeys } from '@/modules/stations/hooks/useStations';
import type { StationDetails } from '@/modules/stations/types/station.types';
import { toApiError } from '@/shared/api';
import { useToast } from '@/shared/ui/Toast';

import { favoritesService } from '../services/favoritesService';
import type { FavoriteListQuery, FavoriteType, FollowingFeedQuery, LibraryState } from '../types/favorites.types';

export const libraryKeys = {
  root: ['me', 'library'] as const,
  state: ['me', 'library', 'state'] as const,
  favorites: (query: FavoriteListQuery) => ['me', 'library', 'favorites', query] as const,
  following: ['me', 'library', 'following'] as const,
  feed: (query: FollowingFeedQuery) => ['me', 'library', 'feed', query] as const,
};

const FIVE_MINUTES = 5 * 60_000;

const STATE_FIELDS: Record<FavoriteType, 'content' | 'podcasts' | 'episodes' | 'stations'> = {
  Content: 'content',
  Podcast: 'podcasts',
  Episode: 'episodes',
  Station: 'stations',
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

function withChange(state: LibraryState | undefined, field: keyof Omit<LibraryState, 'favoritesLimit'>, id: string, present: boolean): LibraryState | undefined {
  if (!state) {
    return state;
  }

  const without = state[field].filter((entry) => entry !== id);

  return { ...state, [field]: present ? [...without, id] : without };
}

/** Sends a visitor to the sign-in page and brings them back to where they were. */
function useSignInFirst(): () => boolean {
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
  const isFavorite = data?.[field].includes(targetId) ?? false;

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
    },
  });

  const toggle = useCallback(() => {
    if (!signInFirst() && !mutation.isPending) {
      mutation.mutate(!isFollowing);
    }
  }, [signInFirst, mutation, isFollowing]);

  return { isFollowing, pending: mutation.isPending, toggle };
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
      favorites: data ? data.content.length + data.podcasts.length + data.episodes.length + data.stations.length : 0,
      following: data?.following.length ?? 0,
    }),
    [data],
  );
}
