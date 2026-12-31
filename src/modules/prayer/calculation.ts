import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PolarCircleResolution, PrayerTimes } from 'adhan';

import { PRAYER_NAMES, PRAYERS } from './prayer.types';
import type { CivilDate, MethodId, PrayerDay, PrayerLocation, PrayerName, PrayerPreferences } from './prayer.types';

/**
 * The method most widely followed in a country, among the ones the calculation knows. It is a starting point: the
 * visitor can pick the method of their own mosque, and every other country starts with the Muslim World League.
 */
const COUNTRY_METHODS: Record<string, MethodId> = {
  SA: 'UmmAlQura',
  YE: 'UmmAlQura',
  BH: 'UmmAlQura',
  OM: 'UmmAlQura',
  AE: 'Dubai',
  KW: 'Kuwait',
  QA: 'Qatar',
  EG: 'Egyptian',
  SD: 'Egyptian',
  LY: 'Egyptian',
  SY: 'Egyptian',
  LB: 'Egyptian',
  IQ: 'Egyptian',
  JO: 'Egyptian',
  PS: 'Egyptian',
  TR: 'Turkey',
  IR: 'Tehran',
  PK: 'Karachi',
  IN: 'Karachi',
  BD: 'Karachi',
  AF: 'Karachi',
  SG: 'Singapore',
  MY: 'Singapore',
  ID: 'Singapore',
  BN: 'Singapore',
  US: 'NorthAmerica',
  CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee',
};

export const DEFAULT_METHOD: MethodId = 'MuslimWorldLeague';

export function methodForCountry(country: string): MethodId {
  return COUNTRY_METHODS[country.toUpperCase()] ?? DEFAULT_METHOD;
}

export function effectiveMethod(location: PrayerLocation, preferences: PrayerPreferences): MethodId {
  return preferences.method === 'auto' ? methodForCountry(location.country) : preferences.method;
}

const civilFormats = new Map<string, Intl.DateTimeFormat>();

/** The calendar date at a place at one instant: the day there can be yesterday or tomorrow where the visitor is. */
export function civilDate(timeZone: string, instant: Date): CivilDate {
  let format = civilFormats.get(timeZone);

  if (!format) {
    format = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' });
    civilFormats.set(timeZone, format);
  }

  const parts = format.formatToParts(instant);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);

  return { year: read('year'), month: read('month'), day: read('day') };
}

export function dateKey({ year, month, day }: CivilDate): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDays(date: CivilDate, days: number): CivilDate {
  const moved = new Date(Date.UTC(date.year, date.month - 1, date.day + days));

  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() };
}

/**
 * The first instant of a calendar day at a place, to the second: midnight there, or the first moment of the day
 * where the clock skips midnight. Found by narrowing down, so it needs no table of time zones of its own.
 */
export function startOfDay(timeZone: string, date: CivilDate): Date {
  const target = dateKey(date);
  const midnightUtc = Date.UTC(date.year, date.month - 1, date.day);
  // Zones run from twelve hours behind UTC to fourteen ahead: the day begins somewhere between these two instants.
  let before = midnightUtc - 15 * 3_600_000;
  let from = midnightUtc + 13 * 3_600_000;

  while (from - before > 1000) {
    const middle = Math.floor((before + from) / 2);

    if (dateKey(civilDate(timeZone, new Date(middle))) >= target) {
      from = middle;
    } else {
      before = middle;
    }
  }

  // A day begins on a whole second, and `from` is less than a second after it.
  return new Date(Math.floor(from / 1000) * 1000);
}

const RAMADAN = 9;
const RAMADAN_ISHA_MINUTES = 30;

let hijriMonthFormat: Intl.DateTimeFormat | null | undefined;

/**
 * The month of the Hijri year, 1 to 12, that a calendar day falls in by the Umm al-Qura calendar, or `null` in a
 * browser that does not know that calendar.
 */
export function hijriMonth(date: CivilDate): number | null {
  if (hijriMonthFormat === undefined) {
    try {
      const format = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' });

      hijriMonthFormat = format.resolvedOptions().calendar === 'islamic-umalqura' ? format : null;
    } catch {
      hijriMonthFormat = null;
    }
  }

  if (!hijriMonthFormat) {
    return null;
  }

  const month = Number(hijriMonthFormat.formatToParts(new Date(Date.UTC(date.year, date.month - 1, date.day, 12))).find((part) => part.type === 'month')?.value);

  return Number.isInteger(month) && month >= 1 && month <= 12 ? month : null;
}

function valid(date: Date | undefined): Date | null {
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

/**
 * The times of one calendar day at a place, as instants. Nothing here depends on the time zone of the browser: the
 * day is the calendar day at the place, and the instants are shown later in the zone of the place.
 */
export function computeDay(location: PrayerLocation, date: CivilDate, preferences: PrayerPreferences): PrayerDay {
  const coordinates = new Coordinates(location.latitude, location.longitude);
  const method = effectiveMethod(location, preferences);
  const parameters = CalculationMethod[method]();

  parameters.madhab = preferences.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  // The dawn and night prayers follow the angle of the method wherever the sun reaches it. Only where it does not
  // (the far north in summer) the middle of the night stands in: the earliest dawn and the latest night of the
  // rules in use, so nobody is told that the fast begins later, or the night prayer earlier, than the method says.
  parameters.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight;
  // Where the sun does not rise or set on this day, the nearest day on which it does stands in for it.
  parameters.polarCircleResolution = PolarCircleResolution.AqrabYaum;

  // Umm al-Qura sets the night prayer ninety minutes after sunset, and two hours after it during Ramadan. The
  // month is the one the bar shows for this day, so a visitor who moved the Hijri date for their country moves
  // this with it.
  if (method === 'UmmAlQura' && hijriMonth(addDays(date, preferences.hijriAdjustment)) === RAMADAN) {
    parameters.adjustments.isha += RAMADAN_ISHA_MINUTES;
  }

  // The library reads the year, month and day of the date it is given and nothing else; noon keeps those three
  // the same whatever daylight saving does to midnight in the browser's own zone.
  const times = new PrayerTimes(coordinates, new Date(date.year, date.month - 1, date.day, 12), parameters);

  return {
    dateKey: dateKey(date),
    times: {
      fajr: valid(times.fajr),
      sunrise: valid(times.sunrise),
      dhuhr: valid(times.dhuhr),
      asr: valid(times.asr),
      maghrib: valid(times.maghrib),
      isha: valid(times.isha),
    },
  };
}

export interface PrayerMoment {
  name: PrayerName;
  at: Date;
}

/** The prayer whose time comes next after `now`: one of today's, or the dawn prayer of tomorrow. */
export function nextPrayer(now: Date, today: PrayerDay, tomorrow: PrayerDay): PrayerMoment | null {
  for (const day of [today, tomorrow]) {
    for (const name of PRAYERS) {
      const at = day.times[name];

      if (at && at.getTime() > now.getTime()) {
        return { name, at };
      }
    }
  }

  return null;
}

/** The prayer whose time has come within the last `windowMs`, if any: the one the bar announces. */
export function currentPrayer(now: Date, yesterday: PrayerDay, today: PrayerDay, windowMs: number): PrayerMoment | null {
  let latest: PrayerMoment | null = null;

  for (const day of [yesterday, today]) {
    for (const name of PRAYERS) {
      const at = day.times[name];

      if (at && at.getTime() <= now.getTime() && now.getTime() - at.getTime() < windowMs && (!latest || at.getTime() > latest.at.getTime())) {
        latest = { name, at };
      }
    }
  }

  return latest;
}

/** `01:05:09`: hours, minutes and seconds until an instant, never negative. */
export function formatCountdown(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
}

function withCalendar(locale: string, calendar: string): string {
  try {
    return new Intl.Locale(locale, { calendar }).toString();
  } catch {
    return locale;
  }
}

export function formatTime(instant: Date | null, locale: string, timeZone: string): string {
  return instant ? new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(instant) : '—';
}

export function formatGregorian(date: CivilDate, locale: string): string {
  // Noon in UTC names the calendar day itself, so no time zone can move it to the day before or after.
  return new Intl.DateTimeFormat(withCalendar(locale, 'gregory'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(date.year, date.month - 1, date.day, 12)),
  );
}

/**
 * The Hijri date of a calendar day by the Umm al-Qura calendar, moved by the visitor's adjustment. The Hijri day
 * begins at sunset, so after the sunset prayer the date is already the next one.
 */
export function formatHijri(date: CivilDate, locale: string, adjustment: number, afterMaghrib: boolean): string {
  const shifted = addDays(date, adjustment + (afterMaghrib ? 1 : 0));

  return new Intl.DateTimeFormat(withCalendar(locale, 'islamic-umalqura'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(shifted.year, shifted.month - 1, shifted.day, 12)),
  );
}

export function isPrayerName(value: string): value is PrayerName {
  return (PRAYER_NAMES as readonly string[]).includes(value);
}
