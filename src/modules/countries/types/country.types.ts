import type { PagedQuery } from '@/shared/api';
import type { CountryTranslation } from '@/shared/types/translations';

export const CONTINENTS = ['Africa', 'Asia', 'Europe', 'NorthAmerica', 'SouthAmerica', 'Oceania', 'Antarctica'] as const;

export type Continent = (typeof CONTINENTS)[number];

export function isContinent(value: string | undefined): value is Continent {
  return CONTINENTS.some((continent) => continent === value);
}

export type CountrySort = 'Featured' | 'Name' | 'Content';

export interface CountryListQuery {
  search?: string;
  continent?: Continent;
  featured?: boolean;
  hasContent?: boolean;
  sort?: CountrySort;
}

export interface CountrySummary {
  id: string;
  /** ISO 3166-1 alpha-2, in capitals. */
  code: string;
  slug: string;
  /** The name in the requested language, or the closest one the platform has. */
  name: string;
  /** The language `name` is written in; it differs from the requested one when a fallback was used. */
  nameLanguageCode: string;
  nameAr: string;
  nameEn: string;
  continent: Continent;
  isFeatured: boolean;
  displayOrder: number;
  coverImageUrl: string | null;
  contentCount: number;
  channelCount: number;
  peopleCount: number;
  representativeCount: number;
}

export interface CountryDetails extends CountrySummary {
  intro: string | null;
  announcement: string | null;
  introAr: string | null;
  announcementAr: string | null;
  seriesCount: number;
  podcastCount: number;
  broadcastCount: number;
  academyCount: number;
  /** Codes of the languages the published content of the country is written in. */
  languages: string[];
}

export interface AdminCountry {
  id: string;
  code: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  continent: Continent;
  isActive: boolean;
  isFeatured: boolean;
  displayOrder: number;
  coverImageUrl: string | null;
  introAr: string | null;
  announcementAr: string | null;
  contentCount: number;
  channelCount: number;
  peopleCount: number;
  representativeCount: number;
  updatedAt: string | null;
  translationLanguages: string[];
  /** Present when one country is read; English comes first and carries the English name. */
  translations: CountryTranslation[] | null;
}

export interface AdminCountryListQuery extends PagedQuery {
  search?: string;
  continent?: Continent;
  isActive?: boolean;
  featured?: boolean;
}

export interface SaveCountryRequest {
  /** Only read when a country is created; it cannot be changed afterwards. */
  code?: string;
  slug?: string | null;
  nameAr: string;
  nameEn: string;
  continent: Continent;
  isActive: boolean;
  isFeatured: boolean;
  displayOrder: number;
  coverImageUrl: string | null;
  introAr: string | null;
  announcementAr: string | null;
  translations?: CountryTranslation[];
}
