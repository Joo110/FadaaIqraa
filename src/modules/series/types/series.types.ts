import type { PersonRef } from '@/modules/people/types/people.types';
import type { AgeGroup, ContentStatus, ContentSummary, ContentType } from '@/modules/content/types/content.types';
import type { MediaProcessingStatus } from '@/modules/mediaLibrary';
import type { PagedQuery } from '@/shared/api';
import type { CourseTranslation } from '@/shared/types/translations';

/** What a series is: a run of episodes, a documentary in several parts, or a programme. */
export type SeriesType = 'Series' | 'Documentary' | 'Program';
export type SeriesSort = 'Latest' | 'Title' | 'DisplayOrder';

export const SERIES_TYPES: readonly SeriesType[] = ['Series', 'Documentary', 'Program'];

export function isSeriesType(value: string | null | undefined): value is SeriesType {
  return SERIES_TYPES.includes(value as SeriesType);
}

/** The texts of a series in one language: title, summary and description, like those of a course. */
export type SeriesTranslation = CourseTranslation;

export interface SeriesSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  type: SeriesType;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseYear: number | null;
  ageGroup: AgeGroup | null;
  isFeatured: boolean;
  languageCode: string;
  /** The language of the returned title; it differs from the requested one when a fallback was used. */
  displayLanguageCode: string;
  stationId: string;
  stationSlug: string;
  stationName: string;
  stationNameAr: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  seasonCount: number;
  /** Published episodes only. */
  episodeCount: number;
  publishedAt: string | null;
  countryCode?: string | null;
}

export interface SeriesEpisode {
  episodeNumber: number;
  content: ContentSummary;
}

export interface Season {
  id: string;
  number: number;
  title: string | null;
  episodes: SeriesEpisode[];
}

export interface SeriesDetails extends SeriesSummary {
  description: string | null;
  trailerUrl: string | null;
  availableLanguages: string[];
  /** The seasons that have published episodes, each with its episodes in order. */
  seasons: Season[];
  people?: PersonRef[];
}

export interface SeriesListQuery extends PagedQuery {
  stationId?: string;
  stationSlug?: string;
  categoryId?: string;
  type?: SeriesType | '';
  language?: string;
  featured?: boolean;
  ageGroup?: AgeGroup | '';
  search?: string;
  sort?: SeriesSort;
  country?: string;
  personId?: string;
}

export interface AdminSeriesListQuery extends SeriesListQuery {
  status?: ContentStatus | '';
}

export interface AdminSeriesEpisode {
  contentId: string;
  slug: string;
  title: string;
  type: ContentType;
  status: ContentStatus;
  episodeNumber: number;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  publishedAt: string | null;
  /** The state of the episode's video when it is a file of the media library. */
  videoStatus: MediaProcessingStatus | null;
}

export interface AdminSeason {
  id: string;
  number: number;
  title: string | null;
  episodes: AdminSeriesEpisode[];
}

export interface AdminSeries {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  type: SeriesType;
  status: ContentStatus;
  stationId: string;
  stationName: string;
  stationNameAr: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  languageId: string;
  languageCode: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerUrl: string | null;
  releaseYear: number | null;
  ageGroup: AgeGroup | null;
  isFeatured: boolean;
  displayOrder: number;
  publishedAt: string | null;
  seasonCount: number;
  /** Every episode, whatever its publishing status. */
  episodeCount: number;
  createdAt: string;
  updatedAt: string | null;
  translationLanguages: string[];
  translations?: SeriesTranslation[] | null;
  /** Only in the answer for one series. */
  seasons?: AdminSeason[] | null;
  countryCode?: string | null;
  people?: PersonRef[];
}

export interface SaveSeriesRequest {
  title: string;
  slug: string | null;
  summary: string | null;
  description: string | null;
  type: SeriesType;
  stationId: string;
  categoryId: string | null;
  languageId: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerUrl: string | null;
  releaseYear: number | null;
  ageGroup: AgeGroup | null;
  isFeatured: boolean;
  displayOrder: number;
  translations?: SeriesTranslation[];
  countryCode?: string | null;
  personIds?: string[];
}

export interface SaveSeasonRequest {
  number: number;
  title: string | null;
}

export interface PlaceEpisodeRequest {
  seasonId: string;
  /** Left out, the item becomes the last episode of the season. */
  episodeNumber?: number | null;
}

export type SeriesWorkflowAction = 'publish' | 'unpublish' | 'archive' | 'restore';
