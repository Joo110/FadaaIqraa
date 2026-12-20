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
}

export interface StationCategory {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  description: string | null;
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
  createdAt: string;
  updatedAt: string | null;
  /** Every language other than Arabic, English included. */
  translations: ProfileTranslation[];
}

export interface AdminStationListQuery extends PagedQuery {
  categoryId?: string;
  status?: StationStatus | '';
  isVisible?: boolean;
  search?: string;
  sortBy?: 'number' | 'name' | 'nameAr' | 'createdAt' | 'displayOrder';
  sortDirection?: SortDirection;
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
}

export interface SaveStationCategoryRequest {
  nameAr: string;
  slug: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  translations: CategoryTranslation[];
}
