import type { ContentCategory, ContentSummary, ContentType } from '@/modules/content/types/content.types';
import type { CountrySummary } from '@/modules/countries/types/country.types';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import type { LiveBroadcast } from '@/modules/live/types/live.types';
import type { PersonSummary } from '@/modules/people/types/people.types';
import type { Episode, Podcast } from '@/modules/podcasts/types/podcast.types';
import type { PublishedQuestion } from '@/modules/questions/types/question.types';
import type { RepresentativeSummary } from '@/modules/representatives/types/representative.types';
import type { SeriesSummary } from '@/modules/series/types/series.types';
import type { StationSummary } from '@/modules/stations/types/station.types';
import type { PagedResult } from '@/shared/api';

export const MIN_SEARCH_LENGTH = 2;

export const SEARCH_DURATIONS = ['Short', 'Medium', 'Long', 'Feature'] as const;
export type SearchDuration = (typeof SEARCH_DURATIONS)[number];

export const SEARCH_QUALITIES = ['Hd', 'FullHd', 'UltraHd'] as const;
export type SearchQuality = (typeof SEARCH_QUALITIES)[number];

export const SEARCH_SCOPES = ['All', 'Recorded', 'Live'] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

export const SEARCH_SORTS = ['Relevance', 'Latest', 'Popular'] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

/** The published-within choices of the search page, in days. */
export const SEARCH_PERIODS = [1, 7, 30, 365] as const;

/** What narrows a search. Every filter but the scope and the order applies to content items only. */
export interface SearchFilters {
  type?: ContentType;
  category?: string;
  country?: string;
  language?: string;
  person?: string;
  station?: string;
  duration?: SearchDuration;
  days?: number;
  quality?: SearchQuality;
  scope?: SearchScope;
  sort?: SearchSort;
  /** Leaves the query as typed: no correction of a word that finds nothing. */
  exact?: boolean;
}

export interface SearchTypeCount {
  type: ContentType;
  count: number;
}

export interface SearchResult {
  query: string;
  /** What the visitor typed, when the search was run with a corrected word instead. */
  correctedFrom?: string | null;
  /** Everything found, over all kinds. An API from before the discovery phase does not send it. */
  total?: number;
  content: PagedResult<ContentSummary>;
  /** How many items of each type match, whatever type is selected. */
  types?: SearchTypeCount[];
  stations: StationSummary[];
  courses: CourseSummary[];
  questions: PublishedQuestion[];
  /** Podcasts and episodes whose title, description, presenters or guests match. An older API leaves them out. */
  podcasts?: Podcast[];
  episodes?: Episode[];
  series?: SeriesSummary[];
  people?: PersonSummary[];
  countries?: CountrySummary[];
  representatives?: RepresentativeSummary[];
  categories?: ContentCategory[];
  broadcasts?: LiveBroadcast[];
}

export type SearchSuggestionKind = 'Content' | 'Series' | 'Podcast' | 'Station' | 'Person' | 'Country' | 'Course' | 'Category' | 'Broadcast';

export interface SearchSuggestion {
  /** The identifier of what is suggested. An API from before it was added does not send it. */
  id?: string;
  kind: SearchSuggestionKind;
  title: string;
  slug: string;
  contentType: ContentType | null;
  imageUrl: string | null;
}

export interface TrendingSearch {
  term: string;
}
