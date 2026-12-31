export const PRAYER_NAMES = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = (typeof PRAYER_NAMES)[number];

/** The five prayers. Sunrise is shown among the times, but it is not a prayer and is never announced. */
export const PRAYERS: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const METHOD_IDS = [
  'MuslimWorldLeague',
  'UmmAlQura',
  'Egyptian',
  'Karachi',
  'Dubai',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Turkey',
  'Tehran',
  'NorthAmerica',
  'MoonsightingCommittee',
] as const;
export type MethodId = (typeof METHOD_IDS)[number];

export type AsrMethod = 'standard' | 'hanafi';

/**
 * Where a place came from: the visitor's device, their own choice of a city, or a first guess from the time zone
 * of the browser that is shown until they do either.
 */
export type LocationSource = 'device' | 'chosen' | 'guess';

export interface PrayerLocation {
  /** The name of the city in Latin letters, or `null` for a position that is near no city of the list. */
  name: string | null;
  /** Its Arabic name, for the cities that have one in the list. */
  nameAr: string | null;
  /** The two-letter code of the country, or an empty text for a city the bar names without a country. */
  country: string;
  latitude: number;
  longitude: number;
  /** The IANA name of the time zone the times are shown in. */
  timeZone: string;
  source: LocationSource;
}

export interface PrayerPreferences {
  /** `auto` follows the country of the place. */
  method: MethodId | 'auto';
  asr: AsrMethod;
  /** Days added to the Hijri date, for countries that begin the month by their own sighting. */
  hijriAdjustment: number;
  /** Whether a sound is played at prayer time. Off until the visitor switches it on. */
  adhan: boolean;
  /** Silences the sound for now without changing the choice above. */
  muted: boolean;
  /** Whether the visitor stopped the bar from scrolling. */
  paused: boolean;
}

export const DEFAULT_PREFERENCES: PrayerPreferences = { method: 'auto', asr: 'standard', hijriAdjustment: 0, adhan: false, muted: false, paused: false };

export const HIJRI_ADJUSTMENTS = [-2, -1, 0, 1, 2] as const;

/** The times of one calendar day at one place. A time is `null` where the sun gives none (inside the polar circles). */
export interface PrayerDay {
  /** The calendar date at the place, as `YYYY-MM-DD`. */
  dateKey: string;
  times: Record<PrayerName, Date | null>;
}

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}
