import type { PersonRef } from '@/modules/people/types/people.types';
import type { MediaFileType, MediaProcessingStatus } from '@/modules/mediaLibrary';
import type { PagedQuery } from '@/shared/api';
import type { CategoryTranslation, ContentTranslation } from '@/shared/types/translations';

export type ContentType = 'Video' | 'Audio' | 'LiveBroadcast' | 'Article' | 'Book' | 'Documentary' | 'Lesson' | 'Event';
/** `Approved` is an item a reviewer passed that still waits to be published. */
export type ContentStatus = 'Draft' | 'InReview' | 'Approved' | 'Published' | 'Archived';
export type ContentRightsType = 'OriginalProduction' | 'Licensed';
export type AgeGroup = 'Ages3To6' | 'Ages7To10' | 'Ages11To14';
export type ContentSort = 'Latest' | 'Oldest' | 'Popular' | 'Title' | 'DisplayOrder';

export const CONTENT_TYPES: readonly ContentType[] = ['Video', 'Audio', 'LiveBroadcast', 'Article', 'Book', 'Documentary', 'Lesson', 'Event'];
/** What the digital library holds, on the public site and in its dashboard section. */
export const LIBRARY_CONTENT_TYPES: readonly ContentType[] = ['Book', 'Article'];
export const CONTENT_STATUSES: readonly ContentStatus[] = ['Draft', 'InReview', 'Approved', 'Published', 'Archived'];
export const RIGHTS_TYPES: readonly ContentRightsType[] = ['OriginalProduction', 'Licensed'];
export const AGE_GROUPS: readonly AgeGroup[] = ['Ages3To6', 'Ages7To10', 'Ages11To14'];
export const PUBLIC_SORTS = ['Latest', 'Oldest', 'Popular', 'Title'] as const satisfies readonly ContentSort[];

export function isContentType(value: string | null | undefined): value is ContentType {
  return CONTENT_TYPES.includes(value as ContentType);
}

export interface ContentSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  type: ContentType;
  thumbnailUrl: string | null;
  authorName: string | null;
  durationSeconds: number | null;
  languageCode: string;
  /** The language the title and the summary are shown in: the requested one, or the closest that has a translation. */
  displayLanguageCode: string;
  stationId: string;
  stationSlug: string;
  stationName: string;
  stationNameAr: string;
  stationNameEn: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  ageGroup: AgeGroup | null;
  isFeatured: boolean;
  startsAt: string | null;
  publishedAt: string | null;
  viewCount: number;
  /** The country the item belongs to, as a two-letter code. An API from before the countries does not send it. */
  countryCode?: string | null;
}

export interface ContentDetails extends Omit<ContentSummary, 'categoryNameAr' | 'categoryNameEn'> {
  body: string | null;
  mediaUrl: string | null;
  /** The original language and every language the item has been translated into. */
  availableLanguages: string[];
  categorySlug: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  academyId: string | null;
  academySlug: string | null;
  endsAt: string | null;
  location: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  /** What the platform knows about a video of its own library: its poster, its sizes and its subtitles. */
  video: ContentVideo | null;
  /** Where the item stands in its series, when it is an episode of a published one. */
  series: ContentSeries | null;
  /** The scholars and presenters named on the item, in the order the editors chose. */
  people?: PersonRef[];
  /** The representative who submitted the item, while that representative is active. */
  representativeId?: string | null;
  representativeSlug?: string | null;
  representativeName?: string | null;
  /** Editorial details, shown with the item. An API from before the editorial workflow does not send them. */
  sourceName?: string | null;
  sourceUrl?: string | null;
  contentWarning?: string | null;
  references?: string | null;
  surahNumber?: number | null;
}

export type TextTrackKind = 'Subtitles' | 'Captions';

export interface ContentTextTrack {
  languageCode: string;
  label: string;
  kind: TextTrackKind;
  url: string;
  isDefault: boolean;
}

export interface ContentVideo {
  posterUrl: string | null;
  width: number;
  height: number;
  /** Whether the video comes in several sizes the player switches between. */
  isAdaptive: boolean;
  /** The heights on offer, smallest first. */
  renditions: number[];
  textTracks: ContentTextTrack[];
}

/** Another episode of the same series, as the player and the page link to it. */
export interface ContentEpisodeLink {
  slug: string;
  title: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  seasonNumber: number;
  episodeNumber: number;
}

export interface ContentSeries {
  id: string;
  slug: string;
  title: string;
  posterUrl: string | null;
  seasonNumber: number;
  seasonTitle: string | null;
  seasonCount: number;
  episodeNumber: number;
  /** The published episodes of the whole series. */
  episodeCount: number;
  previous: ContentEpisodeLink | null;
  next: ContentEpisodeLink | null;
}

/** A file of the media library as the media of an item, the way the dashboard sees it. */
export interface AdminContentVideo {
  assetId: string;
  fileName: string;
  type: MediaFileType;
  status: MediaProcessingStatus;
  progress: number;
  error: string | null;
  originalUrl: string;
  streamUrl: string | null;
  posterUrl: string | null;
  durationSeconds: number | null;
  width: number;
  height: number;
  renditions: number[];
}

export interface ContentListQuery extends PagedQuery {
  stationId?: string;
  stationSlug?: string;
  categoryId?: string;
  academyId?: string;
  type?: ContentType | '';
  language?: string;
  featured?: boolean;
  author?: string;
  ageGroup?: AgeGroup | '';
  search?: string;
  sort?: ContentSort;
  country?: string;
  personId?: string;
  representativeId?: string;
  /** The number of a surah, 1 to 114: only the items an editor tagged with it. */
  surah?: number;
}

export interface AdminContentListQuery extends ContentListQuery {
  status?: ContentStatus | '';
  /** Only items a representative submitted, or only the others. */
  submitted?: boolean;
}

export interface AdminContent {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string | null;
  type: ContentType;
  status: ContentStatus;
  stationId: string;
  stationName: string;
  stationNameAr: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  academyId: string | null;
  academyName: string | null;
  academyNameAr: string | null;
  languageId: string;
  languageCode: string;
  thumbnailUrl: string | null;
  mediaUrl: string | null;
  /** The file of the media library that is the media of the item; `mediaUrl` then holds its address of the moment. */
  mediaAssetId: string | null;
  video: AdminContentVideo | null;
  seriesId: string | null;
  seriesTitle: string | null;
  seasonId: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  durationSeconds: number | null;
  authorName: string | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  rightsType: ContentRightsType;
  licenseReference: string | null;
  ageGroup: AgeGroup | null;
  isFeatured: boolean;
  displayOrder: number;
  publishedAt: string | null;
  viewCount: number;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  createdAt: string;
  updatedAt: string | null;
  translationLanguages: string[];
  /** Sent with a single item, not with the list. */
  translations?: ContentTranslation[] | null;
  countryCode?: string | null;
  people?: PersonRef[];
  representativeId?: string | null;
  representativeName?: string | null;
  /** Editorial details. An API from before the editorial workflow does not send them. */
  sourceName?: string | null;
  sourceUrl?: string | null;
  contentWarning?: string | null;
  references?: string | null;
  surahNumber?: number | null;
}

/** Where an item comes from and what a reader should know before opening it. */
export interface ContentEditorial {
  /** Who the material is attributed to: the producer, the publisher or the original channel. */
  sourceName: string | null;
  sourceUrl: string | null;
  /** Shown above the item on the public site. */
  contentWarning: string | null;
  /** The religious references the item rests on, as the editor wrote them. */
  references: string | null;
  /** The surah the item is about, 1 to 114. */
  surahNumber: number | null;
}

export type ContentReviewAction = 'Submitted' | 'Approved' | 'ChangesRequested' | 'Published' | 'Scheduled' | 'Unpublished' | 'Archived' | 'Restored' | 'Withdrawn';

export const CONTENT_REVIEW_ACTIONS: readonly ContentReviewAction[] = [
  'Submitted',
  'Approved',
  'ChangesRequested',
  'Published',
  'Scheduled',
  'Unpublished',
  'Archived',
  'Restored',
  'Withdrawn',
];

/** One step of the publishing history of an item. */
export interface ContentReviewEntry {
  id: string;
  action: ContentReviewAction;
  actorName: string | null;
  note: string | null;
  createdAt: string;
}

/** How much content waits at each editorial step. */
export interface EditorialSummary {
  inReview: number;
  approved: number;
  scheduled: number;
  drafts: number;
  featured: number;
  /** Whether an item must be approved by a reviewer before it can be published. */
  requireApproval: boolean;
}

export interface SaveContentRequest {
  title: string;
  slug: string | null;
  summary: string | null;
  body: string | null;
  type: ContentType;
  stationId: string;
  categoryId: string | null;
  academyId: string | null;
  languageId: string;
  thumbnailUrl: string | null;
  mediaUrl: string | null;
  /** A video or sound recording of the media library. When it is given, `mediaUrl` is left empty. */
  mediaAssetId: string | null;
  durationSeconds: number | null;
  authorName: string | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  rightsType: ContentRightsType;
  licenseReference: string | null;
  ageGroup: AgeGroup | null;
  isFeatured: boolean;
  displayOrder: number;
  publishedAt: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  /** The complete set of translations. Leave it out to keep the stored translations as they are. */
  translations?: ContentTranslation[];
  countryCode?: string | null;
  /** The complete list of people, in order. Leave it out to keep the stored list. */
  personIds?: string[];
  /** The editorial details. Leave it out to keep the stored ones. */
  editorial?: ContentEditorial;
}

export type ContentWorkflowAction = 'submit' | 'return' | 'approve' | 'requestChanges' | 'publish' | 'unpublish' | 'archive' | 'restore';

export interface ContentCategory {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  description: string | null;
  stationId: string | null;
  stationSlug: string | null;
  displayOrder: number;
  isActive: boolean;
  translations?: CategoryTranslation[] | null;
}

export interface SaveContentCategoryRequest {
  nameAr: string;
  slug: string;
  description: string | null;
  stationId: string | null;
  displayOrder: number;
  isActive: boolean;
  translations: CategoryTranslation[];
}
