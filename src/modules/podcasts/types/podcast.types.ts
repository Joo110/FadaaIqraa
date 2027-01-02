import type { PersonRef } from '@/modules/people/types/people.types';
import type { LiveBroadcast } from '@/modules/live/types/live.types';
import type { PagedQuery } from '@/shared/api';
import type { CategoryTranslation, NameTranslation } from '@/shared/types/translations';

export type PublicationStatus = 'Draft' | 'Published';
export type EpisodeMediaType = 'Audio' | 'Video';
/** Where an episode stands for an editor: not published, published for a later time, or public now. */
export type EpisodeState = 'Draft' | 'Scheduled' | 'Published';
export type PodcastSort = 'Order' | 'Latest';
export type EpisodeSort = 'Latest' | 'Popular' | 'Order';

export const PUBLICATION_STATUSES: readonly PublicationStatus[] = ['Draft', 'Published'];
export const EPISODE_MEDIA_TYPES: readonly EpisodeMediaType[] = ['Audio', 'Video'];
export const EPISODE_SORTS: readonly EpisodeSort[] = ['Latest', 'Popular', 'Order'];

export function isPublicationStatus(value: string): value is PublicationStatus {
  return (PUBLICATION_STATUSES as readonly string[]).includes(value);
}

export function isEpisodeMediaType(value: string): value is EpisodeMediaType {
  return (EPISODE_MEDIA_TYPES as readonly string[]).includes(value);
}

export function isEpisodeSort(value: string): value is EpisodeSort {
  return (EPISODE_SORTS as readonly string[]).includes(value);
}

/** A category of the podcast section. Podcasts and live broadcasts share them. */
export interface PodcastCategory {
  id: string;
  name: string;
  nameAr: string;
  slug: string;
  displayOrder: number;
  isActive: boolean;
  podcastCount: number;
  broadcastCount: number;
  /** Every stored translation; only the dashboard receives them. */
  translations?: NameTranslation[] | null;
}

export interface SavePodcastCategoryRequest {
  nameAr: string;
  slug: string | null;
  displayOrder: number;
  isActive: boolean;
  translations: NameTranslation[];
}

export interface Podcast {
  id: string;
  slug: string;
  /** In the language of the request, or the closest language that has one. */
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  hosts: string | null;
  isFeatured: boolean;
  episodeCount: number;
  latestEpisodeAt: string | null;
  countryCode?: string | null;
  /** Sent with a single podcast, not with a list. */
  people?: PersonRef[];
}

export interface AdminPodcast extends Podcast {
  titleAr: string;
  descriptionAr: string | null;
  status: PublicationStatus;
  publishedAt: string | null;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  translations: CategoryTranslation[];
}

export interface SavePodcastRequest {
  titleAr: string;
  slug: string | null;
  descriptionAr: string | null;
  coverImageUrl: string | null;
  categoryId: string | null;
  hosts: string | null;
  displayOrder: number | null;
  translations: CategoryTranslation[];
  countryCode?: string | null;
  personIds?: string[];
}

export interface PodcastListQuery extends PagedQuery {
  search?: string;
  category?: string;
  categoryId?: string;
  featured?: boolean;
  sort?: PodcastSort;
  country?: string;
  personId?: string;
}

export interface AdminPodcastListQuery extends PodcastListQuery {
  status?: PublicationStatus;
}

export interface Episode {
  id: string;
  slug: string;
  podcastId: string;
  podcastSlug: string;
  podcastTitle: string;
  title: string;
  description: string | null;
  mediaType: EpisodeMediaType;
  /** An uploaded file, an external recording, or the recording of a live broadcast. */
  mediaUrl: string | null;
  durationSeconds: number | null;
  coverImageUrl: string | null;
  podcastCoverImageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  hosts: string | null;
  guests: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  /** When the episode became, or becomes, public. */
  publishAt: string | null;
  isFeatured: boolean;
  playCount: number;
  /** The live broadcast this episode is the recording of. */
  sourceBroadcastId: string | null;
}

export interface AdminEpisode extends Episode {
  titleAr: string;
  descriptionAr: string | null;
  status: PublicationStatus;
  /** Published, due, and inside a published podcast: visitors can open it right now. */
  isPublic: boolean;
  podcastStatus: PublicationStatus;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  translations: CategoryTranslation[];
}

export interface SaveEpisodeRequest {
  podcastId: string;
  titleAr: string;
  slug: string | null;
  descriptionAr: string | null;
  mediaType: EpisodeMediaType;
  mediaUrl: string | null;
  durationSeconds: number | null;
  coverImageUrl: string | null;
  hosts: string | null;
  guests: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  translations: CategoryTranslation[];
}

export interface EpisodeListQuery extends PagedQuery {
  search?: string;
  podcast?: string;
  podcastId?: string;
  category?: string;
  categoryId?: string;
  mediaType?: EpisodeMediaType;
  featured?: boolean;
  sort?: EpisodeSort;
}

export interface AdminEpisodeListQuery extends EpisodeListQuery {
  state?: EpisodeState;
}

/** Everything the podcast page shows before someone searches: one answer of the API. */
export interface PodcastHub {
  liveNow: LiveBroadcast[];
  upcoming: LiveBroadcast[];
  latestEpisodes: Episode[];
  featuredPodcasts: Podcast[];
  featuredEpisodes: Episode[];
  popularEpisodes: Episode[];
  /** The first page of every podcast, in the order of the dashboard; `podcastCount` says how many there are in all. */
  podcasts: Podcast[];
  categories: PodcastCategory[];
  previousBroadcasts: LiveBroadcast[];
  podcastCount: number;
}

/** Draft, scheduled or published, from what the API stores about an episode. */
export function episodeStateOf(episode: Pick<AdminEpisode, 'status' | 'publishAt'>, now = Date.now()): EpisodeState {
  if (episode.status !== 'Published') {
    return 'Draft';
  }

  return episode.publishAt && new Date(episode.publishAt).getTime() > now ? 'Scheduled' : 'Published';
}
