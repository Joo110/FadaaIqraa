import type { AcademySummary } from '@/modules/academies/types/academy.types';
import type { ContentStatus, ContentSummary, ContentType } from '@/modules/content/types/content.types';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import type { LiveBroadcast } from '@/modules/live/types/live.types';
import type { PublicSettings } from '@/modules/platform/types/platform.types';
import type { StationSummary } from '@/modules/stations/types/station.types';
import type { CategoryTranslation, NameTranslation } from '@/shared/types/translations';

export interface HomeData {
  settings: PublicSettings;
  stations: StationSummary[];
  liveStations: StationSummary[];
  /** The broadcasts that are on air. An API from before the live studio does not send the list. */
  liveBroadcasts?: LiveBroadcast[];
  featuredContent: ContentSummary[];
  latestContent: ContentSummary[];
  popularContent: ContentSummary[];
  academies: AcademySummary[];
  featuredCourses: CourseSummary[];
  /** The banners an administrator scheduled for now, in display order. Empty when the default hero is shown. */
  banners: HeroBanner[];
  /** The sections to show, in order. Sections an administrator switched off or scheduled for another time are left out. */
  sections: HomeSectionKey[];
  /** Extra rows of content an administrator composed, in display order. Only rows that have something to show. */
  rows?: HomeRow[];
}

export interface HomeRow {
  id: string;
  /** In the language of the request, or the closest language that has one. */
  title: string;
  items: ContentSummary[];
}

/** How a row gets its items: chosen one by one, or the latest or most viewed content, kept up to date by the API. */
export type HomeRowSelection = 'Manual' | 'Latest' | 'Popular';

export const HOME_ROW_SELECTIONS: readonly HomeRowSelection[] = ['Manual', 'Latest', 'Popular'];

export const HOME_ROW_MAX_ITEMS = 50;

export interface AdminHomeRowItem {
  contentItemId: string;
  title: string;
  type: ContentType;
  status: ContentStatus;
  thumbnailUrl: string | null;
  /** Published at the time of the request; anything else stays in the row but is not shown to visitors. */
  isShown: boolean;
}

export interface AdminHomeRow {
  id: string;
  title: string;
  titleAr: string;
  selection: HomeRowSelection;
  /** Automatic rows only: the type of content, or `null` for every type. */
  contentType: ContentType | null;
  /** Automatic rows only: the channel, or `null` for every channel. */
  stationId: string | null;
  stationName: string | null;
  itemCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  isShownNow: boolean;
  /** How many items visitors would see right now. A row with none is not displayed. */
  shownItemCount: number;
  displayOrder: number;
  /** Rows chosen by hand only, in their order. */
  items: AdminHomeRowItem[];
  translations: NameTranslation[];
}

export interface SaveHomeRowRequest {
  titleAr: string;
  selection: HomeRowSelection;
  contentType: ContentType | null;
  stationId: string | null;
  itemCount: number;
  contentItemIds: string[];
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  /** The complete set of translations: a language that is left out is removed. */
  translations: NameTranslation[];
}

export type HomeSectionKey = 'live' | 'stations' | 'content' | 'learning' | 'portals' | 'community';

/** The order of the home page before an administrator changes it. */
export const HOME_SECTION_KEYS: readonly HomeSectionKey[] = ['live', 'stations', 'content', 'learning', 'portals', 'community'];

export function isHomeSectionKey(value: string): value is HomeSectionKey {
  return (HOME_SECTION_KEYS as readonly string[]).includes(value);
}

export interface HeroBanner {
  id: string;
  /** In the language of the request, or the closest language that has one. */
  title: string;
  description: string | null;
  imageUrl: string | null;
  stationId: string | null;
  stationSlug: string | null;
  stationName: string | null;
  /** True only while the linked channel is launched and has a stream. */
  isLive: boolean;
  /** A path of this site or a web address; `null` hides the button. */
  watchUrl: string | null;
  moreUrl: string | null;
}

export interface AdminHeroBanner {
  id: string;
  title: string;
  titleAr: string;
  descriptionAr: string | null;
  imageUrl: string | null;
  stationId: string | null;
  stationName: string | null;
  stationNameAr: string | null;
  watchUrl: string | null;
  moreUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  /** Active and inside its schedule at the time of the request. */
  isShownNow: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  /** Title (as `name`) and description in every language other than Arabic. */
  translations: CategoryTranslation[];
}

export interface SaveHeroBannerRequest {
  titleAr: string;
  descriptionAr: string | null;
  imageUrl: string | null;
  stationId: string | null;
  watchUrl: string | null;
  moreUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  /** The complete set of translations: a language that is left out is removed. */
  translations: CategoryTranslation[];
}

export interface AdminHomeSection {
  key: HomeSectionKey;
  displayOrder: number;
  isEnabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
  isShownNow: boolean;
}

export interface HomeSectionInput {
  key: HomeSectionKey;
  isEnabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
}
