import { DEFAULT_PREFERENCES, HIJRI_ADJUSTMENTS, METHOD_IDS } from './prayer.types';
import type { LocationSource, PrayerLocation, PrayerPreferences } from './prayer.types';

const LOCATION_KEY = 'fadaa-iqraa.prayer.location';
const PREFERENCES_KEY = 'fadaa-iqraa.prayer.preferences';
const ADHAN_KEY = 'fadaa-iqraa.prayer.adhan-played';
const SOURCES: readonly LocationSource[] = ['device', 'chosen', 'guess'];

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);

    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    // Storage switched off, or something else wrote under the key: the bar then starts as for a new visitor.
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing in some browsers refuses to store. The choice then lasts for this visit only.
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isValidTimeZone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== 'string' || timeZone === '') {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en', { timeZone });

    return true;
  } catch {
    return false;
  }
}

export function toLocation(value: unknown): PrayerLocation | null {
  if (!isObject(value)) {
    return null;
  }

  const { name, nameAr, country, latitude, longitude, timeZone, source } = value;

  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    !isValidTimeZone(timeZone) ||
    !SOURCES.includes(source as LocationSource)
  ) {
    return null;
  }

  return {
    name: typeof name === 'string' && name !== '' ? name : null,
    nameAr: typeof nameAr === 'string' && nameAr !== '' ? nameAr : null,
    country: typeof country === 'string' && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : '',
    latitude,
    longitude,
    timeZone,
    source: source as LocationSource,
  };
}

export function toPreferences(value: unknown): PrayerPreferences {
  if (!isObject(value)) {
    return DEFAULT_PREFERENCES;
  }

  return {
    method: value.method === 'auto' || (METHOD_IDS as readonly unknown[]).includes(value.method) ? (value.method as PrayerPreferences['method']) : DEFAULT_PREFERENCES.method,
    asr: value.asr === 'hanafi' ? 'hanafi' : 'standard',
    hijriAdjustment: (HIJRI_ADJUSTMENTS as readonly unknown[]).includes(value.hijriAdjustment) ? (value.hijriAdjustment as number) : 0,
    adhan: value.adhan === true,
    muted: value.muted === true,
    paused: value.paused === true,
  };
}

export const prayerStorage = {
  location(): PrayerLocation | null {
    return toLocation(read(LOCATION_KEY));
  },
  saveLocation(location: PrayerLocation): void {
    write(LOCATION_KEY, location);
  },
  preferences(): PrayerPreferences {
    return toPreferences(read(PREFERENCES_KEY));
  },
  savePreferences(preferences: PrayerPreferences): void {
    write(PREFERENCES_KEY, preferences);
  },
  /** The prayer the sound was last played for, as written by any tab of this browser. */
  lastAdhan(): string | null {
    const value = read(ADHAN_KEY);

    return typeof value === 'string' ? value : null;
  },
  saveLastAdhan(key: string): void {
    write(ADHAN_KEY, key);
  },
};

export const PRAYER_STORAGE_KEYS = { location: LOCATION_KEY, preferences: PREFERENCES_KEY, adhan: ADHAN_KEY } as const;
