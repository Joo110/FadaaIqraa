import { isValidTimeZone } from './preferences';
import type { PrayerLocation } from './prayer.types';
import zoneDefaults from './data/zones.json';

/** A city of the list: name, country code, latitude, longitude, index of its time zone, and an Arabic name if it has one. */
type CityRow = [string, string, number, number, number, string?];

interface CityData {
  zones: string[];
  cities: CityRow[];
}

export interface City {
  name: string;
  nameAr: string | null;
  country: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

/** A place further than this from every city of the list is shown without a city name. */
const NEAREST_CITY_KM = 120;
const EARTH_RADIUS_KM = 6371;

let loading: Promise<City[]> | null = null;

/** The list of cities. It is fetched the first time it is needed: when the visitor looks for a city or shares their position. */
export function loadCities(): Promise<City[]> {
  loading ??= import('./data/cities.json')
    .then((module) => {
      const data = module.default as unknown as CityData;

      return data.cities.map(([name, country, latitude, longitude, zone, nameAr]) => ({
        name,
        nameAr: nameAr ?? null,
        country,
        latitude,
        longitude,
        timeZone: data.zones[zone] ?? 'UTC',
      }));
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });

  return loading;
}

/** The answer of `browserTimeZone`, asked of the browser once: the question is not a cheap one. */
let knownTimeZone: string | null | undefined;

export function browserTimeZone(): string | null {
  if (knownTimeZone !== undefined) {
    return knownTimeZone;
  }

  try {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;

    knownTimeZone = isValidTimeZone(zone) ? zone : null;
  } catch {
    knownTimeZone = null;
  }

  return knownTimeZone;
}

/** For the tests, which give the browser one time zone after another. */
export function forgetBrowserTimeZone(): void {
  knownTimeZone = undefined;
}

/**
 * A first guess of where the visitor is, from the time zone of their browser alone: the city the zone is named
 * after, or its largest one. `null` for a browser that reports no usable zone (plain UTC, for one), in which case
 * the bar asks for a city instead of assuming one.
 */
export function guessFromTimeZone(timeZone: string | null = browserTimeZone()): PrayerLocation | null {
  if (!timeZone) {
    return null;
  }

  const row = (zoneDefaults as Record<string, (string | number)[] | undefined>)[timeZone];

  if (!row) {
    return null;
  }

  const [name, country, latitude, longitude, nameAr] = row;

  return {
    name: String(name),
    nameAr: typeof nameAr === 'string' && nameAr !== '' ? nameAr : null,
    country: String(country),
    latitude: Number(latitude),
    longitude: Number(longitude),
    // The zone the browser reports is the one the times are shown in, also when the list knows it by an older name.
    timeZone,
    source: 'guess',
  };
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function distanceKm(first: { latitude: number; longitude: number }, second: { latitude: number; longitude: number }): number {
  const latitude = toRadians(second.latitude - first.latitude);
  const longitude = toRadians(second.longitude - first.longitude);
  const a = Math.sin(latitude / 2) ** 2 + Math.cos(toRadians(first.latitude)) * Math.cos(toRadians(second.latitude)) * Math.sin(longitude / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function nearestCity(cities: readonly City[], position: { latitude: number; longitude: number }): { city: City; distanceKm: number } | null {
  let best: { city: City; distanceKm: number } | null = null;

  for (const city of cities) {
    // A cheap test first: a city more than a few degrees of latitude away cannot be the nearest one that counts.
    if (Math.abs(city.latitude - position.latitude) > 3) {
      continue;
    }

    const distance = distanceKm(position, city);

    if (!best || distance < best.distanceKm) {
      best = { city, distanceKm: distance };
    }
  }

  return best;
}

/**
 * The place of a position the device reported. The position is rounded to about a kilometre before it is kept, and
 * it never leaves the browser: the times are calculated on the device.
 */
export function locationFromPosition(cities: readonly City[], latitude: number, longitude: number, timeZone: string | null = browserTimeZone()): PrayerLocation {
  const position = { latitude: Math.round(latitude * 100) / 100, longitude: Math.round(longitude * 100) / 100 };
  const nearest = nearestCity(cities, position);
  const near = nearest && nearest.distanceKm <= NEAREST_CITY_KM ? nearest.city : null;

  return {
    name: near?.name ?? null,
    nameAr: near?.nameAr ?? null,
    country: near?.country ?? nearest?.city.country ?? '',
    ...position,
    // The device is at the position, so its own zone is the zone of the place; the nearest city is the fallback.
    timeZone: timeZone ?? nearest?.city.timeZone ?? 'UTC',
    source: 'device',
  };
}

export function locationFromCity(city: City): PrayerLocation {
  return { name: city.name, nameAr: city.nameAr, country: city.country, latitude: city.latitude, longitude: city.longitude, timeZone: city.timeZone, source: 'chosen' };
}

/** The largest cities of a country, for a visitor who told the site which country is theirs. The list is ordered by size. */
export function citiesOfCountry(cities: readonly City[], country: string, limit = 8): City[] {
  const code = country.toUpperCase();
  const found: City[] = [];

  for (const city of cities) {
    if (city.country === code) {
      found.push(city);

      if (found.length >= limit) {
        break;
      }
    }
  }

  return found;
}

/** Folds a text for searching: no accents, no Arabic vowel signs, one spelling of the letters people type either way. */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/['’`-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface CitySearchOptions {
  /** Gives the name of a country in the language of the interface, so a visitor can search by it. */
  countryName: (code: string) => string;
  limit?: number;
}

/**
 * Cities matching what the visitor typed: by the name of the city in Latin or Arabic letters, or by the name of
 * the country. Names that begin with the text come first; within each group the largest cities do.
 */
export function searchCities(cities: readonly City[], query: string, { countryName, limit = 30 }: CitySearchOptions): City[] {
  const needle = foldForSearch(query);

  if (needle.length < 2) {
    return [];
  }

  const starts: City[] = [];
  const contains: City[] = [];
  const byCountry: City[] = [];
  const countries = new Map<string, string>();

  for (const city of cities) {
    const name = foldForSearch(city.name);
    const arabic = city.nameAr ? foldForSearch(city.nameAr) : '';

    if (name.startsWith(needle) || (arabic !== '' && arabic.startsWith(needle))) {
      starts.push(city);
    } else if (name.includes(needle) || (arabic !== '' && arabic.includes(needle))) {
      contains.push(city);
    } else if (city.country) {
      let country = countries.get(city.country);

      if (country === undefined) {
        country = foldForSearch(countryName(city.country));
        countries.set(city.country, country);
      }

      if (country.startsWith(needle)) {
        byCountry.push(city);
      }
    }

    if (starts.length >= limit) {
      break;
    }
  }

  return [...starts, ...contains, ...byCountry].slice(0, limit);
}
