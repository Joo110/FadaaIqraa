import type { PagedQuery } from '@/shared/api';

import type { ContentSummary, ContentType } from '@/modules/content/types/content.types';
import type { Episode, Podcast } from '@/modules/podcasts/types/podcast.types';
import type { SeriesSummary } from '@/modules/series/types/series.types';
import type { StationSummary } from '@/modules/stations/types/station.types';

export type FavoriteType = 'Content' | 'Podcast' | 'Episode' | 'Station' | 'Series';

export const FAVORITE_TYPES: readonly FavoriteType[] = ['Content', 'Series', 'Podcast', 'Episode', 'Station'];

/** The identifiers of everything the member saved or follows: one small answer that marks every button on every page. */
export interface LibraryState {
  content: string[];
  podcasts: string[];
  episodes: string[];
  stations: string[];
  /** Series the member saved. An API from before the series does not send the list. */
  series?: string[];
  following: string[];
  /** Scholars and presenters the member follows. An API from before the directory does not send the list. */
  people?: string[];
  favoritesLimit: number;
  /** Content the member saved to watch later. An API from before that list does not send it. */
  watchLater?: string[];
  watchLaterLimit?: number;
}

export interface PersonFollowState {
  personId: string;
  isFollowing: boolean;
  followerCount: number;
}

export interface WatchLaterState {
  contentItemId: string;
  isSaved: boolean;
}

export interface WatchLaterQuery extends PagedQuery {
  type?: ContentType;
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
  series?: SeriesSummary | null;
}

/** How far the member is in one item. An item that was never played has zeros and no date. */
export interface WatchProgress {
  contentItemId: string;
  positionSeconds: number;
  durationSeconds: number;
  isCompleted: boolean;
  updatedAt: string | null;
}

/** An item of the viewing history, with where the member stopped. */
export interface WatchItem {
  content: ContentSummary;
  positionSeconds: number;
  durationSeconds: number;
  isCompleted: boolean;
  watchedAt: string;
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
