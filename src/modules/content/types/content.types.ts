import type { PagedQuery } from '@/shared/api';
import type { CategoryTranslation, ContentTranslation } from '@/shared/types/translations';

export type ContentType = 'Video' | 'Audio' | 'LiveBroadcast' | 'Article' | 'Book' | 'Documentary' | 'Lesson' | 'Event';
export type ContentStatus = 'Draft' | 'InReview' | 'Published' | 'Archived';
export type ContentRightsType = 'OriginalProduction' | 'Licensed';
export type AgeGroup = 'Ages3To6' | 'Ages7To10' | 'Ages11To14';
export type ContentSort = 'Latest' | 'Oldest' | 'Popular' | 'Title' | 'DisplayOrder';

export const CONTENT_TYPES: readonly ContentType[] = ['Video', 'Audio', 'LiveBroadcast', 'Article', 'Book', 'Documentary', 'Lesson', 'Event'];
/** What the digital library holds, on the public site and in its dashboard section. */
export const LIBRARY_CONTENT_TYPES: readonly ContentType[] = ['Book', 'Article'];
export const CONTENT_STATUSES: readonly ContentStatus[] = ['Draft', 'InReview', 'Published', 'Archived'];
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
}

export interface AdminContentListQuery extends ContentListQuery {
  status?: ContentStatus | '';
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
}

export type ContentWorkflowAction = 'submit' | 'return' | 'publish' | 'unpublish' | 'archive' | 'restore';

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
