import type { PagedQuery, SortDirection } from '@/shared/api';
import type { CategoryTranslation, ProfileTranslation } from '@/shared/types/translations';

export type StationStatus = 'Planned' | 'Live';

export const STATION_STATUSES: readonly StationStatus[] = ['Planned', 'Live'];

export interface StationSummary {
  id: string;
  number: number;
  slug: string;
  /** The name in the language of the request, or the closest language that has one. */
  name: string;
  specialization: string;
  nameAr: string;
  nameEn: string | null;
  specializationAr: string;
  specializationEn: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  status: StationStatus;
  hasLiveStream: boolean;
  categoryId: string;
  categorySlug: string;
  displayOrder: number;
  /** The main channel this one belongs to; `null` for a main channel. */
  parentStationId: string | null;
  parentSlug: string | null;
  /** How many visible subchannels a main channel has. */
  subchannelCount: number;
  /** How many members follow the channel. */
  followersCount: number;
  countryCode?: string | null;
  /** The channel is run or confirmed by the platform itself. */
  isVerified?: boolean;
}

export type SocialPlatform = 'Website' | 'YouTube' | 'X' | 'Facebook' | 'Instagram' | 'Telegram' | 'WhatsApp' | 'TikTok';

export const SOCIAL_PLATFORMS: readonly SocialPlatform[] = ['Website', 'YouTube', 'X', 'Facebook', 'Instagram', 'Telegram', 'WhatsApp', 'TikTok'];

export interface StationLink {
  platform: SocialPlatform;
  url: string;
}

export interface StationSection {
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
}

export interface StationDetails {
  id: string;
  number: number;
  slug: string;
  name: string;
  specialization: string;
  description: string | null;
  nameAr: string;
  nameEn: string | null;
  specializationAr: string;
  specializationEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  liveStreamUrl: string | null;
  status: StationStatus;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryNameAr: string;
  categoryNameEn: string | null;
  displayOrder: number;
  publishedContentCount: number;
  sections: StationSection[];
  parentStationId: string | null;
  /** The main channel of a subchannel, when visitors may see it. */
  parent: StationSummary | null;
  subchannels: StationSummary[];
  links: StationLink[];
  /** Views of everything the channel has published. */
  totalViews: number;
  /** How many members follow the channel. */
  followersCount: number;
  /** Codes of the languages the published content is in. */
  languages: string[];
  countryCode?: string | null;
  isVerified?: boolean;
}

export interface StationCategory {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  description: string | null;
  /** The picture shown beside the name of the category, when it has one. */
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  stationCount: number;
  /** Sent by the dashboard endpoints only. */
  translations?: CategoryTranslation[] | null;
}

export interface StationListQuery extends PagedQuery {
  categoryId?: string;
  categorySlug?: string;
  status?: StationStatus | '';
  search?: string;
  parentId?: string;
  parentSlug?: string;
  /** Leaves subchannels out: they are reached from the page of their main channel. */
  topLevelOnly?: boolean;
  country?: string;
}

export interface AdminStation {
  id: string;
  number: number;
  slug: string;
  name: string;
  specialization: string;
  nameAr: string;
  nameEn: string | null;
  specializationAr: string;
  specializationEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  liveStreamUrl: string | null;
  status: StationStatus;
  isVisible: boolean;
  categoryId: string;
  categoryName: string;
  categoryNameAr: string;
  displayOrder: number;
  contentCount: number;
  parentStationId: string | null;
  /** The name of the main channel in the language of the request. */
  parentName: string | null;
  parentNameAr: string | null;
  subchannelCount: number;
  links: StationLink[];
  createdAt: string;
  updatedAt: string | null;
  /** Every language other than Arabic, English included. */
  translations: ProfileTranslation[];
  countryCode?: string | null;
  isVerified?: boolean;
}

export interface AdminStationListQuery extends PagedQuery {
  categoryId?: string;
  status?: StationStatus | '';
  isVisible?: boolean;
  search?: string;
  parentId?: string;
  topLevelOnly?: boolean;
  sortBy?: 'number' | 'name' | 'nameAr' | 'createdAt' | 'displayOrder';
  sortDirection?: SortDirection;
  country?: string;
}

export interface SaveStationRequest {
  number: number;
  slug: string;
  nameAr: string;
  specializationAr: string;
  descriptionAr: string | null;
  /** The complete set of translations: a language that is left out is removed. */
  translations: ProfileTranslation[];
  logoUrl: string | null;
  coverImageUrl: string | null;
  liveStreamUrl: string | null;
  categoryId: string;
  status: StationStatus;
  isVisible: boolean;
  displayOrder: number;
  /** `null` makes the station a main channel. */
  parentStationId: string | null;
  /** The complete set of links: a platform that is left out is removed. */
  links: StationLink[];
  countryCode?: string | null;
  isVerified?: boolean;
}

export interface StationOrderItem {
  id: string;
  displayOrder: number;
}

export interface SaveStationCategoryRequest {
  nameAr: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  translations: CategoryTranslation[];
}
