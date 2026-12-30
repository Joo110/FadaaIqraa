import type { AdminStation, StationCategory } from '@/modules/stations/types/station.types';
import type { CategoryTranslation } from '@/shared/types/translations';

export type CategoryKind = 'station' | 'content' | 'question';

export interface CategoryRecord {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  description?: string | null;
  /** Station categories only. */
  imageUrl?: string | null;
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
  /** Station categories only; the other kinds do not send it. */
  imageUrl: string | null;
  stationId: string | null;
  displayOrder: number;
  isActive: boolean;
  translations: CategoryTranslation[];
}

/** One thematic category of the suggested structure and the stations, by number, that belong under it. */
export interface SuggestedStationCategory {
  slug: string;
  nameAr: string;
  nameEn: string;
  stationNumbers: readonly number[];
}

export interface StructurePlanGroup {
  suggestion: SuggestedStationCategory;
  /** The category with this address, when the platform already has it. */
  existing: StationCategory | null;
  stations: AdminStation[];
  /** The stations that are not under this category yet. */
  moves: AdminStation[];
}

export interface StructurePlan {
  groups: StructurePlanGroup[];
  categoriesToCreate: number;
  stationsToMove: number;
  nextDisplayOrder: number;
}

export interface StructureResult {
  createdCategories: number;
  movedStations: number;
}
