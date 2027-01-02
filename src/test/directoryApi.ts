import type { AdminCountry, CountryDetails, CountrySummary } from '@/modules/countries/types/country.types';
import type { AdminPerson, PersonDetails, PersonRef, PersonSummary } from '@/modules/people/types/people.types';
import type {
  AdminApplication,
  AdminRepresentative,
  MyApplication,
  MyRepresentative,
  MyRepresentativeState,
  RepresentativeDetails,
  RepresentativeSummary,
  Submission,
} from '@/modules/representatives/types/representative.types';

import { requestLanguage } from './harness';

interface CountrySeed {
  code: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  continent: CountrySummary['continent'];
}

const SEEDS: readonly CountrySeed[] = [
  { code: 'EG', slug: 'egypt', nameAr: 'مصر', nameEn: 'Egypt', continent: 'Africa' },
  { code: 'SA', slug: 'saudi-arabia', nameAr: 'السعودية', nameEn: 'Saudi Arabia', continent: 'Asia' },
  { code: 'ID', slug: 'indonesia', nameAr: 'إندونيسيا', nameEn: 'Indonesia', continent: 'Asia' },
  { code: 'TR', slug: 'turkiye', nameAr: 'تركيا', nameEn: 'Türkiye', continent: 'Asia' },
  { code: 'DE', slug: 'germany', nameAr: 'ألمانيا', nameEn: 'Germany', continent: 'Europe' },
];

/** A country as the public list sends it, named in Arabic or English the way the API does for those two languages. */
export function country(code: string, overrides: Partial<CountrySummary> = {}, language = 'ar'): CountrySummary {
  const seed = SEEDS.find((entry) => entry.code === code) ?? { code, slug: code.toLowerCase(), nameAr: code, nameEn: code, continent: 'Asia' as const };
  const arabic = language.toLowerCase().startsWith('ar');

  return {
    id: `country-${seed.code}`,
    code: seed.code,
    slug: seed.slug,
    // Any other language gets the English name back, marked as English, and the page names the country itself.
    name: arabic ? seed.nameAr : seed.nameEn,
    nameLanguageCode: arabic ? 'ar' : 'en',
    nameAr: seed.nameAr,
    nameEn: seed.nameEn,
    continent: seed.continent,
    isFeatured: false,
    displayOrder: 0,
    coverImageUrl: null,
    contentCount: 0,
    channelCount: 0,
    peopleCount: 0,
    representativeCount: 0,
    ...overrides,
  };
}

export function countriesFor(config: { headers?: unknown }, overrides: Record<string, Partial<CountrySummary>> = {}): CountrySummary[] {
  const language = requestLanguage(config);

  return SEEDS.map((seed) => country(seed.code, overrides[seed.code], language));
}

export function countryDetails(code: string, overrides: Partial<CountryDetails> = {}, language = 'ar'): CountryDetails {
  return {
    ...country(code, {}, language),
    intro: null,
    announcement: null,
    introAr: null,
    announcementAr: null,
    seriesCount: 0,
    podcastCount: 0,
    broadcastCount: 0,
    academyCount: 0,
    languages: [],
    ...overrides,
  };
}

export function adminCountry(code: string, overrides: Partial<AdminCountry> = {}): AdminCountry {
  const summary = country(code);

  return {
    id: summary.id,
    code: summary.code,
    slug: summary.slug,
    nameAr: summary.nameAr,
    nameEn: summary.nameEn,
    continent: summary.continent,
    isActive: true,
    isFeatured: false,
    displayOrder: 0,
    coverImageUrl: null,
    introAr: null,
    announcementAr: null,
    contentCount: 0,
    channelCount: 0,
    peopleCount: 0,
    representativeCount: 0,
    updatedAt: null,
    translationLanguages: ['en'],
    translations: null,
    ...overrides,
  };
}

export function person(id: string, name: string, overrides: Partial<PersonSummary> = {}): PersonSummary {
  return {
    id,
    slug: id,
    name,
    nameAr: name,
    type: 'Scholar',
    specialization: null,
    specializationAr: null,
    photoUrl: null,
    countryCode: null,
    languages: ['ar'],
    isVerified: false,
    isFeatured: false,
    contentCount: 0,
    followerCount: 0,
    ...overrides,
  };
}

export function personDetails(id: string, name: string, overrides: Partial<PersonDetails> = {}): PersonDetails {
  return { ...person(id, name), bio: null, bioAr: null, seriesCount: 0, podcastCount: 0, contentTypes: [], stations: [], ...overrides };
}

export function personRef(id: string, name: string, overrides: Partial<PersonRef> = {}): PersonRef {
  return { id, slug: id, name, nameAr: name, type: 'Scholar', photoUrl: null, isVerified: false, isPublished: true, ...overrides };
}

export function adminPerson(id: string, name: string, overrides: Partial<AdminPerson> = {}): AdminPerson {
  return {
    id,
    slug: id,
    name,
    nameAr: name,
    type: 'Scholar',
    specializationAr: null,
    bioAr: null,
    photoUrl: null,
    countryCode: null,
    languages: ['ar'],
    isPublished: true,
    isVerified: false,
    verifiedAt: null,
    isFeatured: false,
    displayOrder: 0,
    contentCount: 0,
    followerCount: 0,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: null,
    translationLanguages: [],
    translations: null,
    ...overrides,
  };
}

export function representative(id: string, displayName: string, overrides: Partial<RepresentativeSummary> = {}): RepresentativeSummary {
  return {
    id,
    slug: id,
    displayName,
    photoUrl: null,
    countryCode: 'ID',
    city: null,
    roleTitle: null,
    isVerified: false,
    languages: ['ar'],
    countryCodes: ['ID'],
    ...overrides,
  };
}

export function representativeDetails(id: string, displayName: string, overrides: Partial<RepresentativeDetails> = {}): RepresentativeDetails {
  return { ...representative(id, displayName), bio: null, expertise: null, responsibilities: null, publicContact: null, contentCount: 0, stations: [], ...overrides };
}

export function myApplication(overrides: Partial<MyApplication> = {}): MyApplication {
  return {
    id: 'application-1',
    fullName: 'عضو اختبار',
    countryCode: 'ID',
    city: 'جاكرتا',
    email: 'member@example.test',
    phoneNumber: null,
    languages: ['ar', 'id'],
    background: null,
    experience: null,
    motivation: 'أريد أن أخدم بلدي',
    contribution: null,
    documentsUrl: null,
    status: 'Pending',
    submittedAt: '2026-12-20T10:00:00Z',
    reviewedAt: null,
    ...overrides,
  };
}

export function myRepresentative(overrides: Partial<MyRepresentative> = {}): MyRepresentative {
  return {
    id: 'representative-1',
    slug: 'member-test',
    displayName: 'عضو اختبار',
    photoUrl: null,
    countryCode: 'ID',
    countryCodes: ['ID', 'EG'],
    roleTitle: null,
    status: 'Active',
    isVerified: false,
    draftCount: 1,
    inReviewCount: 0,
    publishedCount: 2,
    ...overrides,
  };
}

export function representativeState(overrides: Partial<MyRepresentativeState> = {}): MyRepresentativeState {
  return { application: null, representative: null, canApply: true, ...overrides };
}

export function submission(id: string, title: string, overrides: Partial<Submission> = {}): Submission {
  return {
    id,
    slug: id,
    title,
    summary: null,
    body: 'نص المادة',
    type: 'Article',
    status: 'Draft',
    countryCode: 'ID',
    stationId: 'station-2',
    stationName: 'إقرأ للقرآن الكريم',
    languageId: 'language-1',
    languageCode: 'ar',
    categoryId: null,
    thumbnailUrl: null,
    mediaUrl: null,
    durationSeconds: null,
    startsAt: null,
    endsAt: null,
    location: null,
    publishedAt: null,
    createdAt: '2026-12-20T10:00:00Z',
    updatedAt: null,
    ...overrides,
  };
}

export function adminApplication(overrides: Partial<AdminApplication> = {}): AdminApplication {
  return {
    id: 'application-1',
    userId: 'user-1',
    userEmail: 'member@example.test',
    userName: 'عضو اختبار',
    fullName: 'أحمد الجاوي',
    countryCode: 'ID',
    city: 'جاكرتا',
    email: 'contact@example.test',
    phoneNumber: '+62 811 000 000',
    languages: ['ar', 'id'],
    background: 'معلّم',
    experience: null,
    motivation: 'أريد أن أخدم بلدي',
    contribution: null,
    documentsUrl: null,
    status: 'Pending',
    reviewNote: null,
    submittedAt: '2026-12-20T10:00:00Z',
    reviewedAt: null,
    representativeId: null,
    ...overrides,
  };
}

export function adminRepresentative(id: string, displayName: string, overrides: Partial<AdminRepresentative> = {}): AdminRepresentative {
  return {
    id,
    userId: 'user-1',
    userEmail: 'member@example.test',
    userName: 'عضو اختبار',
    applicationId: null,
    slug: id,
    displayName,
    photoUrl: null,
    countryCode: 'ID',
    countryCodes: ['ID'],
    city: null,
    roleTitle: null,
    bio: null,
    languages: ['ar'],
    expertise: null,
    responsibilities: null,
    publicContact: null,
    showContact: false,
    status: 'Active',
    isVerified: false,
    displayOrder: 0,
    submissionCount: 0,
    pendingCount: 0,
    publishedCount: 0,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: null,
    ...overrides,
  };
}
