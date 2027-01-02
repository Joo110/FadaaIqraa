import type { ContentSummary } from '@/modules/content/types/content.types';
import type { WatchItem } from '@/modules/favorites/types/favorites.types';
import type { PagedResult } from '@/shared/api';

/** A private list of items in the order the member gave them. */
export interface Playlist {
  id: string;
  name: string;
  /** Items that are published right now; an item that was taken down is not counted. */
  itemCount: number;
  /** Pictures of the first items, for the cover of the list. */
  covers: string[];
  /** Whether the list holds the item the request asked about; `null` when it asked about none. */
  contains: boolean | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistDetails {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  items: PagedResult<ContentSummary>;
}

/** The limits of the API, for the texts that explain them. */
export const PLAYLIST_NAME_LENGTH = 120;

export interface RecommendationPreferences {
  /** Language codes of the content the member prefers; empty for every language. */
  languages: string[];
  /** The topics the member chose, as identifiers of content categories. */
  categoryIds: string[];
  /** Whether what the member watched shapes what is recommended. */
  useHistory: boolean;
}

export interface NotificationPreferences {
  channels: boolean;
  people: boolean;
  series: boolean;
  reminders: boolean;
  allLive: boolean;
  documentaries: boolean;
  announcements: boolean;
  applications: boolean;
  email: boolean;
}

export type NotificationPreferenceKey = keyof NotificationPreferences;

/** The kinds of notification a member can switch on and off, in the order the page lists them. */
export const NOTIFICATION_PREFERENCE_KEYS: readonly Exclude<NotificationPreferenceKey, 'email'>[] = [
  'series',
  'channels',
  'people',
  'reminders',
  'allLive',
  'documentaries',
  'announcements',
  'applications',
];

export interface MemberPreferences {
  recommendations: RecommendationPreferences;
  notifications: NotificationPreferences;
  /** Whether the server has an e-mail account to send from. Without one the e-mail switch does nothing. */
  emailAvailable: boolean;
  maxLanguages: number;
  maxInterests: number;
}

export interface LibraryCounts {
  favorites: number;
  watchLater: number;
  history: number;
  inProgress: number;
  following: number;
  people: number;
  series: number;
  playlists: number;
}

/** The first page of the member's library: how much there is of everything and the first items of each list. */
export interface LibraryOverview {
  counts: LibraryCounts;
  continueWatching: WatchItem[];
  watchLater: ContentSummary[];
  favorites: ContentSummary[];
  playlists: Playlist[];
}

/** Why an item is recommended. The rules are fixed, so every recommendation can say which one chose it. */
export type RecommendationReason = 'followed_person' | 'followed_channel' | 'series' | 'interest' | 'history' | 'country' | 'popular';

export const RECOMMENDATION_REASONS: readonly RecommendationReason[] = ['followed_person', 'followed_channel', 'series', 'interest', 'history', 'country', 'popular'];

export interface Recommendation {
  content: ContentSummary;
  reason: string;
  /** The channel, the topic or the country code the reason is about; `null` for a reason that names nothing. */
  subject: string | null;
}
