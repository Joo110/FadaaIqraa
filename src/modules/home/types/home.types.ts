import type { AcademySummary } from '@/modules/academies/types/academy.types';
import type { AgeGroup, ContentRightsType, ContentStatus, ContentSummary, ContentType } from '@/modules/content/types/content.types';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import type { LiveBroadcast } from '@/modules/live/types/live.types';
import type { PublicSettings } from '@/modules/platform/types/platform.types';
import type { Episode, Podcast } from '@/modules/podcasts/types/podcast.types';
import type { SeriesSummary } from '@/modules/series/types/series.types';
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
  /** The first part of the page: built-in blocks and sections in one order. An API from before the sections does not send it. */
  layout?: HomeLayout | null;
  /** The announcement above the main menu, or nothing while none is scheduled. */
  announcement?: Announcement | null;
  /** The season that is on now; its sections lead the page. An API from before the seasons does not send it. */
  season?: HomeSeason | null;
}

/** A time of the year the dashboard switched on, with the days it lasts when they were given. */
export interface HomeSeason {
  key: string;
  startsAt: string | null;
  endsAt: string | null;
}

/** The pages sections can be placed on: the home page and the themed pages. */
export const HOME_PAGE_KEYS = ['home', 'quran', 'knowledge', 'hajj', 'family', 'ramadan'] as const;

export type HomePageKey = (typeof HOME_PAGE_KEYS)[number];

/** The themed pages: everything a section can be placed on except the home page. */
export const HUB_KEYS = ['quran', 'knowledge', 'hajj', 'family', 'ramadan'] as const;

export type HubKey = (typeof HUB_KEYS)[number];

export function isHomePageKey(value: string | null | undefined): value is HomePageKey {
  return (HOME_PAGE_KEYS as readonly string[]).includes(value ?? '');
}

export function isHubKey(value: string | null | undefined): value is HubKey {
  return (HUB_KEYS as readonly string[]).includes(value ?? '');
}

/** Why one item of the recommended section was chosen. */
export interface HomeReason {
  contentItemId: string;
  reason: string;
  subject: string | null;
}

/** A themed page as visitors get it. A page without sections that have items is not active. */
export interface Hub {
  key: string;
  isActive: boolean;
  sections: HomeSectionView[];
}

/** The text an administrator shows above the main menu. A new revision is shown again to visitors who closed the last one. */
export interface Announcement {
  id: string;
  revision: number;
  text: string;
  showBadge: boolean;
  showFeedback: boolean;
  isDismissible: boolean;
}

/** How the cards of a section are drawn. */
export type HomeRowStyle = 'Standard' | 'Cinematic' | 'Poster' | 'Featured' | 'Ranked';

export const HOME_ROW_STYLES: readonly HomeRowStyle[] = ['Standard', 'Cinematic', 'Poster', 'Featured', 'Ranked'];

/** What a section lists: content items, live broadcasts, podcasts, podcast episodes or series. */
export type HomeItemKind = 'Content' | 'Broadcast' | 'Podcast' | 'Episode' | 'Series';

/** How far the signed-in member got in one item of a section. */
export interface HomeProgress {
  contentItemId: string;
  positionSeconds: number;
  durationSeconds: number;
}

/** A banner either fills the screen with its picture, or shows its text beside a framed picture. */
export type HeroLayout = 'Split' | 'Cinematic';

export const HERO_LAYOUTS: readonly HeroLayout[] = ['Cinematic', 'Split'];

/** One section of the home page as visitors get it. A personal section arrives empty and is filled for the signed-in member. */
export interface HomeSectionView {
  id: string;
  title: string;
  style: HomeRowStyle;
  kind: HomeItemKind;
  personal: boolean;
  /** The page that shows everything the section draws from, or `null` when there is none. */
  moreUrl: string | null;
  content: ContentSummary[];
  broadcasts: LiveBroadcast[];
  podcasts: Podcast[];
  episodes: Episode[];
  /** An API from before the series does not send the two lists below. */
  series?: SeriesSummary[];
  /** Where the member stopped in the items of the section; only the section of unfinished items has any. */
  progress?: HomeProgress[];
  /** An API from before the recommendations does not send the fields below. */
  selection?: HomeRowSelection;
  /** Whether only a signed-in member has this section. A section by country is personal without needing one. */
  needsMember?: boolean;
  /** The page the section was placed on; a section of the season appears on the home page while the season lasts. */
  page?: string;
  /** Recommended sections only: the rule that chose each item. */
  reasons?: HomeReason[];
}

export type HomeLayoutEntry = { kind: 'block'; key: string; section?: null } | { kind: 'section'; key?: null; section: HomeSectionView };

/** A part of the home page. `nextOffset` asks for the part after it while `hasMore` is set. */
export interface HomeLayout {
  entries: HomeLayoutEntry[];
  hasMore: boolean;
  nextOffset: number;
}

export interface HomeRow {
  id: string;
  /** In the language of the request, or the closest language that has one. */
  title: string;
  items: ContentSummary[];
}

/** How a row gets its items: chosen one by one, or the latest or most viewed content, kept up to date by the API. */
export type HomeRowSelection =
  | 'Manual'
  | 'Latest'
  | 'Popular'
  | 'Trending'
  | 'Featured'
  | 'LiveNow'
  | 'UpcomingLive'
  | 'LiveReplays'
  | 'Podcasts'
  | 'PodcastEpisodes'
  | 'Favorites'
  | 'FollowedChannels'
  | 'WatchLater'
  | 'ContinueWatching'
  | 'Series'
  | 'Recommended'
  | 'FromCountry';

export const HOME_ROW_SELECTIONS: readonly HomeRowSelection[] = [
  'Manual',
  'Latest',
  'Popular',
  'Trending',
  'Featured',
  'LiveNow',
  'UpcomingLive',
  'LiveReplays',
  'Podcasts',
  'PodcastEpisodes',
  'Favorites',
  'FollowedChannels',
  'WatchLater',
  'ContinueWatching',
  'Series',
  'Recommended',
  'FromCountry',
];

/** The rules that list content items and can be narrowed by type, channel, category, language and the like. */
export const CONTENT_RULES: readonly HomeRowSelection[] = ['Latest', 'Popular', 'Trending', 'Featured'];

/** The rule that lists series. It takes the channel, category, language and age filters, but not the ones of single items. */
export const SERIES_RULE: HomeRowSelection = 'Series';

/** The rules that list broadcasts, podcasts or episodes and can be narrowed by a podcast category. */
export const CATEGORY_RULES: readonly HomeRowSelection[] = ['LiveNow', 'UpcomingLive', 'LiveReplays', 'Podcasts', 'PodcastEpisodes'];

/** The rules that are filled for one person or one country. A themed page is the same for everyone, so it has none of them. */
export const PERSONAL_RULES: readonly HomeRowSelection[] = ['Favorites', 'FollowedChannels', 'WatchLater', 'ContinueWatching', 'Recommended', 'FromCountry'];

/** Where each themed page is on the site. */
export const HUB_PATHS: Readonly<Record<HubKey, string>> = {
  quran: '/quran',
  knowledge: '/knowledge',
  hajj: '/hajj',
  family: '/family',
  ramadan: '/ramadan',
};

export const HOME_ROW_MAX_PERIOD_DAYS = 90;
/** The most sections with content a home page may be set to show. */
export const HOME_MAX_SECTIONS_LIMIT = 40;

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
  style: HomeRowStyle;
  itemKind: HomeItemKind;
  /** Filled from the lists of the signed-in member; such a section is not counted here. */
  isPersonal: boolean;
  categoryId: string | null;
  categoryName: string | null;
  /** The language the content is available in, as a language code. */
  contentLanguage: string | null;
  ageGroup: AgeGroup | null;
  childrenOnly: boolean;
  rightsType: ContentRightsType | null;
  minDurationSeconds: number | null;
  maxDurationSeconds: number | null;
  /** Trending only: how many days of views count. */
  periodDays: number | null;
  podcastCategoryId: string | null;
  podcastCategoryName: string | null;
  /** The interface languages the section is shown to. Empty for everyone. */
  targetLanguages: string[];
  /** The template the section was created from, if any. */
  templateKey: string | null;
  /** The page the section is placed on. An API from before the themed pages does not send it. */
  page?: string;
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
  style: HomeRowStyle;
  categoryId: string | null;
  contentLanguage: string | null;
  ageGroup: AgeGroup | null;
  childrenOnly: boolean;
  rightsType: ContentRightsType | null;
  minDurationSeconds: number | null;
  maxDurationSeconds: number | null;
  periodDays: number | null;
  podcastCategoryId: string | null;
  targetLanguages: string[];
  itemCount: number;
  contentItemIds: string[];
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  /** The page to place the section on. Left out, a new section goes to the home page and an existing one stays. */
  page?: string;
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
  /** An API from before the cinematic banners does not send the fields below. */
  layout?: HeroLayout;
  /** A picture for narrow screens; the main picture is used where there is none. */
  mobileImageUrl?: string | null;
  /** A short silent video that is fetched only once the banner has been on a wide screen for a moment. */
  previewVideoUrl?: string | null;
  /** The item the banner features: its card details, and what the favorite and watch later buttons act on. */
  content?: ContentSummary | null;
  broadcast?: LiveBroadcast | null;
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
  layout: HeroLayout;
  mobileImageUrl: string | null;
  previewVideoUrl: string | null;
  contentItemId: string | null;
  contentTitle: string | null;
  liveBroadcastId: string | null;
  broadcastTitle: string | null;
  targetLanguages: string[];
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
  layout: HeroLayout;
  mobileImageUrl: string | null;
  previewVideoUrl: string | null;
  contentItemId: string | null;
  liveBroadcastId: string | null;
  targetLanguages: string[];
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

/** One line of the home page in the dashboard: a built-in block or a section. */
export type AdminHomeLayoutEntry = { kind: 'block'; block: AdminHomeSection; row: null } | { kind: 'section'; block: null; row: AdminHomeRow };

export interface AdminHomeLayout {
  entries: AdminHomeLayoutEntry[];
  /** The most sections with content the page shows; the ones after it are left out. */
  maxSections: number;
  /** Whether featured content fills the hero while no banner is shown. */
  autoFeaturedHero: boolean;
  bannerCount: number;
  shownBannerCount: number;
}

export type HomeLayoutOrderEntry = { kind: 'block'; key: string } | { kind: 'section'; id: string };

/** What a template still needs before a section can be made from it. */
export type HomeTemplateNeed = 'category' | 'station' | 'language' | 'items';

export interface HomeSectionTemplate {
  key: string;
  group: string;
  /** In the language of the request. */
  title: string;
  selection: HomeRowSelection;
  style: HomeRowStyle;
  itemKind: HomeItemKind;
  isPersonal: boolean;
  itemCount: number;
  needs: HomeTemplateNeed | null;
  recommended: boolean;
  alreadyAdded: boolean;
}

export interface CreateFromTemplateRequest {
  key: string;
  /** The page to place the section on; the home page when left out. */
  page?: string;
  categoryId?: string | null;
  stationId?: string | null;
  contentLanguage?: string | null;
}
