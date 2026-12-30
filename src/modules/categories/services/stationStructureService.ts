import { adminStationCategoryService, adminStationService } from '@/modules/stations/services/stationService';
import type { AdminStation, SaveStationRequest, StationCategory } from '@/modules/stations/types/station.types';
import { MAX_PAGE_SIZE } from '@/shared/api';

import { SUGGESTED_STATION_CATEGORIES } from '../constants/suggestedStationCategories';
import type { StructurePlan, StructureResult } from '../types/category.types';

/** Every station, hidden ones included: the dashboard list is paged, so all its pages are read. */
export async function loadAllAdminStations(signal?: AbortSignal): Promise<AdminStation[]> {
  const stations: AdminStation[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await adminStationService.list({ page, pageSize: MAX_PAGE_SIZE, sortBy: 'number', sortDirection: 'Asc' }, signal);
    stations.push(...result.items);
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return stations;
}

/** What applying the suggestion would do with the categories and stations the platform has now. */
export function buildStructurePlan(categories: readonly StationCategory[], stations: readonly AdminStation[]): StructurePlan {
  const categoriesBySlug = new Map(categories.map((category) => [category.slug, category]));
  const stationsByNumber = new Map(stations.map((station) => [station.number, station]));

  const groups = SUGGESTED_STATION_CATEGORIES.map((suggestion) => {
    const existing = categoriesBySlug.get(suggestion.slug) ?? null;
    const members = suggestion.stationNumbers.map((number) => stationsByNumber.get(number)).filter((station): station is AdminStation => station !== undefined);

    return { suggestion, existing, stations: members, moves: members.filter((station) => existing === null || station.categoryId !== existing.id) };
  });

  return {
    groups,
    categoriesToCreate: groups.filter((group) => group.existing === null).length,
    stationsToMove: groups.reduce((count, group) => count + group.moves.length, 0),
    nextDisplayOrder: Math.max(0, ...categories.map((category) => category.displayOrder)) + 1,
  };
}

function toSaveRequest(station: AdminStation, categoryId: string): SaveStationRequest {
  return {
    number: station.number,
    slug: station.slug,
    nameAr: station.nameAr,
    specializationAr: station.specializationAr,
    descriptionAr: station.descriptionAr,
    // The request replaces the whole set of translations, so the stored ones are sent back unchanged.
    translations: station.translations,
    logoUrl: station.logoUrl,
    coverImageUrl: station.coverImageUrl,
    liveStreamUrl: station.liveStreamUrl,
    categoryId,
    status: station.status,
    isVisible: station.isVisible,
    displayOrder: station.displayOrder,
    parentStationId: station.parentStationId,
    links: station.links,
  };
}

/**
 * Creates the missing categories and moves the stations, one request at a time. Nothing is deleted and no station text
 * is changed; a failure part-way leaves the steps already done in place, and applying again continues from there.
 */
export async function applyStructurePlan(plan: StructurePlan): Promise<StructureResult> {
  const result: StructureResult = { createdCategories: 0, movedStations: 0 };
  let displayOrder = plan.nextDisplayOrder;

  for (const group of plan.groups) {
    let categoryId = group.existing?.id ?? null;

    if (categoryId === null) {
      const created = await adminStationCategoryService.create({
        nameAr: group.suggestion.nameAr,
        slug: group.suggestion.slug,
        description: null,
        imageUrl: null,
        displayOrder,
        isActive: true,
        translations: [{ languageCode: 'en', name: group.suggestion.nameEn, description: null }],
      });

      categoryId = created.id;
      displayOrder += 1;
      result.createdCategories += 1;
    }

    for (const station of group.moves) {
      await adminStationService.update(station.id, toSaveRequest(station, categoryId));
      result.movedStations += 1;
    }
  }

  return result;
}
