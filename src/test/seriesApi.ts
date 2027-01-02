import type { AdminContent, ContentDetails, ContentSummary } from '@/modules/content/types/content.types';
import type { AdminSeason, AdminSeries, AdminSeriesEpisode, Season, SeriesDetails, SeriesSummary } from '@/modules/series/types/series.types';

export function contentSummary(id: string, title: string, overrides: Partial<ContentSummary> = {}): ContentSummary {
  return {
    id,
    slug: id,
    title,
    summary: null,
    type: 'Video',
    thumbnailUrl: null,
    authorName: null,
    durationSeconds: null,
    languageCode: 'ar',
    displayLanguageCode: 'ar',
    stationId: 'station-2',
    stationSlug: 'quran-kareem',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    stationNameEn: null,
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    categoryNameEn: null,
    ageGroup: null,
    isFeatured: false,
    startsAt: null,
    publishedAt: '2026-12-01T10:00:00Z',
    viewCount: 0,
    ...overrides,
  };
}

export function contentDetails(id: string, title: string, overrides: Partial<ContentDetails> = {}): ContentDetails {
  const { categoryNameAr, categoryNameEn, ...summary } = contentSummary(id, title);

  return {
    ...summary,
    categoryNameAr,
    categoryNameEn,
    body: null,
    mediaUrl: null,
    availableLanguages: ['ar'],
    categorySlug: null,
    academyId: null,
    academySlug: null,
    endsAt: null,
    location: null,
    metaTitle: null,
    metaDescription: null,
    metaKeywords: null,
    video: null,
    series: null,
    ...overrides,
  };
}

export function seriesSummary(id: string, title: string, overrides: Partial<SeriesSummary> = {}): SeriesSummary {
  return {
    id,
    slug: id,
    title,
    summary: null,
    type: 'Series',
    posterUrl: null,
    backdropUrl: null,
    releaseYear: null,
    ageGroup: null,
    isFeatured: false,
    languageCode: 'ar',
    displayLanguageCode: 'ar',
    stationId: 'station-2',
    stationSlug: 'quran-kareem',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    seasonCount: 1,
    episodeCount: 0,
    publishedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

/** A season whose episodes are numbered from one in the order given. */
export function season(id: string, number: number, episodes: ContentSummary[], title: string | null = null): Season {
  return { id, number, title, episodes: episodes.map((content, index) => ({ episodeNumber: index + 1, content })) };
}

export function seriesDetails(id: string, title: string, seasons: Season[], overrides: Partial<SeriesDetails> = {}): SeriesDetails {
  return {
    ...seriesSummary(id, title, { seasonCount: seasons.length, episodeCount: seasons.reduce((count, item) => count + item.episodes.length, 0) }),
    description: null,
    trailerUrl: null,
    availableLanguages: ['ar'],
    seasons,
    ...overrides,
  };
}

export function adminEpisode(contentId: string, title: string, episodeNumber: number, overrides: Partial<AdminSeriesEpisode> = {}): AdminSeriesEpisode {
  return {
    contentId,
    slug: contentId,
    title,
    type: 'Video',
    status: 'Published',
    episodeNumber,
    thumbnailUrl: null,
    durationSeconds: null,
    publishedAt: '2026-12-01T10:00:00Z',
    videoStatus: null,
    ...overrides,
  };
}

export function adminSeason(id: string, number: number, episodes: AdminSeriesEpisode[] = [], title: string | null = null): AdminSeason {
  return { id, number, title, episodes };
}

export function adminSeries(id: string, title: string, overrides: Partial<AdminSeries> = {}): AdminSeries {
  const seasons = overrides.seasons ?? [adminSeason(`${id}-s1`, 1)];

  return {
    id,
    slug: id,
    title,
    summary: null,
    description: null,
    type: 'Series',
    status: 'Draft',
    stationId: 'station-2',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    languageId: 'lang-ar',
    languageCode: 'ar',
    posterUrl: null,
    backdropUrl: null,
    trailerUrl: null,
    releaseYear: null,
    ageGroup: null,
    isFeatured: false,
    displayOrder: 0,
    publishedAt: null,
    seasonCount: seasons.length,
    episodeCount: seasons.reduce((count, item) => count + item.episodes.length, 0),
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: null,
    translationLanguages: [],
    translations: [],
    ...overrides,
    seasons,
  };
}

export function adminContent(id: string, title: string, overrides: Partial<AdminContent> = {}): AdminContent {
  return {
    id,
    slug: id,
    title,
    summary: null,
    body: null,
    type: 'Video',
    status: 'Draft',
    stationId: 'station-2',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    academyId: null,
    academyName: null,
    academyNameAr: null,
    languageId: 'lang-ar',
    languageCode: 'ar',
    thumbnailUrl: null,
    mediaUrl: null,
    mediaAssetId: null,
    video: null,
    seriesId: null,
    seriesTitle: null,
    seasonId: null,
    seasonNumber: null,
    episodeNumber: null,
    durationSeconds: null,
    authorName: null,
    startsAt: null,
    endsAt: null,
    location: null,
    rightsType: 'OriginalProduction',
    licenseReference: null,
    ageGroup: null,
    isFeatured: false,
    displayOrder: 0,
    publishedAt: null,
    viewCount: 0,
    metaTitle: null,
    metaDescription: null,
    metaKeywords: null,
    createdAt: '2026-03-01T00:00:00Z',
    updatedAt: null,
    translationLanguages: [],
    translations: [],
    ...overrides,
  };
}
