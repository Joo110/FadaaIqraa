import type { PagedQuery } from '@/shared/api';
import type { ProfileTranslation } from '@/shared/types/translations';

export const PERSON_TYPES = ['Scholar', 'Reciter', 'Teacher', 'Presenter', 'Guest'] as const;

export type PersonType = (typeof PERSON_TYPES)[number];

export function isPersonType(value: string | undefined): value is PersonType {
  return PERSON_TYPES.some((type) => type === value);
}

export type PersonSort = 'Featured' | 'Name' | 'Latest' | 'Followers';

/** A person as named on a piece of content, a series or a podcast. */
export interface PersonRef {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  type: PersonType;
  photoUrl: string | null;
  isVerified: boolean;
  /** False for a profile the public site does not show; only the dashboard receives those. */
  isPublished: boolean;
}

export interface PersonSummary {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  type: PersonType;
  specialization: string | null;
  specializationAr: string | null;
  photoUrl: string | null;
  countryCode: string | null;
  /** Codes of the languages the person speaks. */
  languages: string[];
  isVerified: boolean;
  isFeatured: boolean;
  contentCount: number;
  followerCount: number;
}

export interface PersonStation {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  logoUrl: string | null;
  contentCount: number;
}

export interface PersonContentType {
  type: string;
  count: number;
}

export interface PersonDetails extends PersonSummary {
  bio: string | null;
  bioAr: string | null;
  seriesCount: number;
  podcastCount: number;
  contentTypes: PersonContentType[];
  stations: PersonStation[];
}

export interface PersonListQuery extends PagedQuery {
  type?: PersonType;
  country?: string;
  language?: string;
  verified?: boolean;
  featured?: boolean;
  search?: string;
  sort?: PersonSort;
}

export interface AdminPerson {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  type: PersonType;
  specializationAr: string | null;
  bioAr: string | null;
  photoUrl: string | null;
  countryCode: string | null;
  languages: string[];
  isPublished: boolean;
  isVerified: boolean;
  verifiedAt: string | null;
  isFeatured: boolean;
  displayOrder: number;
  contentCount: number;
  followerCount: number;
  createdAt: string;
  updatedAt: string | null;
  translationLanguages: string[];
  translations: ProfileTranslation[] | null;
}

export interface AdminPersonListQuery extends PagedQuery {
  type?: PersonType;
  country?: string;
  isPublished?: boolean;
  isVerified?: boolean;
  search?: string;
}

export interface SavePersonRequest {
  nameAr: string;
  slug?: string | null;
  type: PersonType;
  specializationAr: string | null;
  bioAr: string | null;
  photoUrl: string | null;
  countryCode: string | null;
  languages: string[];
  isPublished: boolean;
  isFeatured: boolean;
  displayOrder: number;
  translations?: ProfileTranslation[];
}
