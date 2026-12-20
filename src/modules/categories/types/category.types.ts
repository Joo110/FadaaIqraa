import type { CategoryTranslation } from '@/shared/types/translations';

export type CategoryKind = 'station' | 'content' | 'question';

export interface CategoryRecord {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  description?: string | null;
  stationId?: string | null;
  displayOrder: number;
  isActive: boolean;
  translations?: CategoryTranslation[] | null;
  stationCount?: number;
}

export interface SaveCategoryInput {
  nameAr: string;
  slug: string;
  description: string | null;
  stationId: string | null;
  displayOrder: number;
  isActive: boolean;
  translations: CategoryTranslation[];
}
