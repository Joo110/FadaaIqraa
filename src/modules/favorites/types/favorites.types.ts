import type { PagedQuery } from '@/shared/api';

import type { ContentSummary, ContentType } from '@/modules/content/types/content.types';
import type { Episode, Podcast } from '@/modules/podcasts/types/podcast.types';
import type { StationSummary } from '@/modules/stations/types/station.types';

export type FavoriteType = 'Content' | 'Podcast' | 'Episode' | 'Station';

export const FAVORITE_TYPES: readonly FavoriteType[] = ['Content', 'Podcast', 'Episode', 'Station'];

/** The identifiers of everything the member saved or follows: one small answer that marks every button on every page. */
export interface LibraryState {
  content: string[];
  podcasts: string[];
  episodes: string[];
  stations: string[];
  following: string[];
  favoritesLimit: number;
}

export interface FavoriteItem {
  id: string;
  type: FavoriteType;
  targetId: string;
  addedAt: string;
  content: ContentSummary | null;
  podcast: Podcast | null;
  episode: Episode | null;
  station: StationSummary | null;
}

export interface FavoriteState {
  type: FavoriteType;
  targetId: string;
  isFavorite: boolean;
}

export interface FollowState {
  stationId: string;
  isFollowing: boolean;
  followersCount: number;
}

export interface FavoriteListQuery extends PagedQuery {
  type?: FavoriteType;
}

export interface FollowingFeedQuery extends PagedQuery {
  type?: ContentType;
}
