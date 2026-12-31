import { afterEach, describe, expect, it } from 'vitest';

import { addDays, civilDate, computeDay, currentPrayer, dateKey, effectiveMethod, formatCountdown, formatGregorian, formatHijri, formatTime, hijriMonth, methodForCountry, nextPrayer, startOfDay } from './calculation';
import { DEFAULT_PREFERENCES } from './prayer.types';
import type { CivilDate, MethodId, PrayerLocation, PrayerName, PrayerPreferences } from './prayer.types';

/*
 * A second calculation, written here from the published formulas of the PrayTimes.org method and sharing no code
 * with the library the site uses. Where the two agree, to the minute, an error in either is unlikely.
 */
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const sin = (degrees: number) => Math.sin(rad(degrees));
const cos = (degrees: number) => Math.cos(rad(degrees));
const tan = (degrees: number) => Math.tan(rad(degrees));
const fix = (value: number, mod: number) => ((value % mod) + mod) % mod;

function julian(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const m = month <= 2 ? month + 12 : month;
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);

  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

function sun(jd: number): { declination: number; equation: number } {
  const d = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * d, 360);
  const q = fix(280.459 + 0.98564736 * d, 360);
  const l = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * d;
  const ra = fix(deg(Math.atan2(cos(e) * sin(l), cos(l))) / 15, 24);

  return { declination: deg(Math.asin(sin(e) * sin(l))), equation: q / 15 - ra };
}

interface Angles {
  fajr: number;
  isha?: number;
  ishaMinutes?: number;
  maghrib?: number;
}

/** The six times of one calendar day as instants, by the second calculation. */
function reference(latitude: number, longitude: number, date: CivilDate, angles: Angles, shadow: number): Record<PrayerName, Date> {
  const jd = julian(date.year, date.month, date.day) - longitude / (15 * 24);
  const noon = (time: number) => fix(12 - sun(jd + time).equation, 24);
  const atAngle = (angle: number, time: number, before: boolean) => {
    const declination = sun(jd + time).declination;
    const hours = deg(Math.acos((-sin(angle) - sin(declination) * sin(latitude)) / (cos(declination) * cos(latitude)))) / 15;

    return noon(time) + (before ? -hours : hours);
  };
  const asr = (time: number) => {
    const declination = sun(jd + time).declination;
    const angle = -deg(Math.atan(1 / (shadow + tan(Math.abs(latitude - declination)))));

    return atAngle(angle, time, false);
  };

  let times = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };

  // Each pass reads the position of the sun at the time found by the pass before; two passes settle to the second.
  for (let pass = 0; pass < 3; pass += 1) {
    times = {
      fajr: atAngle(angles.fajr, times.fajr / 24, true),
      sunrise: atAngle(0.833, times.sunrise / 24, true),
      dhuhr: noon(times.dhuhr / 24),
      asr: asr(times.asr / 24),
      maghrib: atAngle(angles.maghrib ?? 0.833, times.maghrib / 24, false),
      isha: angles.isha ? atAngle(angles.isha, times.isha / 24, false) : times.isha,
    };
  }

  const instant = (hours: number) => new Date(Date.UTC(date.year, date.month - 1, date.day) + (hours - longitude / 15) * 3_600_000);
  const result = {
    fajr: instant(times.fajr),
    sunrise: instant(times.sunrise),
    dhuhr: instant(times.dhuhr),
    asr: instant(times.asr),
    maghrib: instant(times.maghrib),
    isha: instant(times.isha),
  };

  if (angles.ishaMinutes) {
    result.isha = new Date(result.maghrib.getTime() + angles.ishaMinutes * 60_000);
  }

  return result;
}

const ANGLES: Partial<Record<MethodId, Angles>> = {
  MuslimWorldLeague: { fajr: 18, isha: 17 },
  Egyptian: { fajr: 19.5, isha: 17.5 },
  Karachi: { fajr: 18, isha: 18 },
  UmmAlQura: { fajr: 18.5, ishaMinutes: 90 },
  Kuwait: { fajr: 18, isha: 17.5 },
  Qatar: { fajr: 18, ishaMinutes: 90 },
  NorthAmerica: { fajr: 15, isha: 15 },
};

function place(name: string, country: string, latitude: number, longitude: number, timeZone: string): PrayerLocation {
  return { name, nameAr: null, country, latitude, longitude, timeZone, source: 'chosen' };
}

const MAKKAH = place('Makkah', 'SA', 21.42, 39.83, 'Asia/Riyadh');
const CAIRO = place('Cairo', 'EG', 30.05, 31.25, 'Africa/Cairo');
const ISTANBUL = place('Istanbul', 'TR', 41.01, 28.98, 'Europe/Istanbul');
const KARACHI = place('Karachi', 'PK', 24.87, 66.99, 'Asia/Karachi');
const JAKARTA = place('Jakarta', 'ID', -6.17, 106.83, 'Asia/Jakarta');
const NEW_YORK = place('New York', 'US', 40.75, -73.98, 'America/New_York');
const LONDON = place('London', 'GB', 51.5, -0.12, 'Europe/London');
const SYDNEY = place('Sydney', 'AU', -33.92, 151.19, 'Australia/Sydney');
const TROMSO = place('Tromso', 'NO', 69.65, 18.96, 'Europe/Oslo');

const DATES: CivilDate[] = [
  { year: 2026, month: 1, day: 15 },
  { year: 2026, month: 3, day: 20 },
  { year: 2026, month: 6, day: 21 },
  { year: 2026, month: 9, day: 23 },
  { year: 2026, month: 12, day: 30 },
  { year: 2027, month: 2, day: 28 },
  { year: 2028, month: 2, day: 29 },
];

const NAMES: PrayerName[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const originalZone = process.env.TZ;

function prefs(overrides: Partial<PrayerPreferences> = {}): PrayerPreferences {
  return { ...DEFAULT_PREFERENCES, ...overrides };
}

afterEach(() => {
  process.env.TZ = originalZone;
});

describe('prayer times', () => {
  it('agrees with a second, independent calculation to within two minutes', () => {
    // The far north in summer is left out: there the library applies its high-latitude rule, which the plain
    // formulas of the second calculation do not have.
    const places = [MAKKAH, CAIRO, ISTANBUL, KARACHI, JAKARTA, NEW_YORK, SYDNEY];
    let compared = 0;
    let worst = 0;

    for (const location of places) {
      for (const date of DATES) {
        for (const [method, angles] of Object.entries(ANGLES) as [MethodId, Angles][]) {
          for (const asr of ['standard', 'hanafi'] as const) {
            const mine = computeDay(location, date, prefs({ method, asr }));
            const other = reference(location.latitude, location.longitude, date, angles, asr === 'hanafi' ? 2 : 1);

            // 28 February 2027 is the 21st of Ramadan 1448, when Umm al-Qura sets the night prayer half an hour later.
            if (method === 'UmmAlQura' && dateKey(date) === '2027-02-28') {
              other.isha = new Date(other.isha.getTime() + 30 * 60_000);
            }

            for (const name of NAMES) {
              const difference = Math.abs((mine.times[name]?.getTime() ?? NaN) - other[name].getTime()) / 60_000;

              worst = Math.max(worst, difference);
              compared += 1;
              expect(difference, `${location.name} ${dateKey(date)} ${method} ${asr} ${name}`).toBeLessThanOrEqual(2);
            }
          }
        }
      }
    }

    expect(compared).toBe(7 * 7 * 7 * 2 * 6);
    expect(worst).toBeGreaterThan(0);
  });

  it('applies what the other five methods add to the plain angles', () => {
    // What each authority adds, in minutes, as the library that does the astronomy publishes it.
    const cases: [MethodId, Angles, Partial<Record<PrayerName, number>>, number][] = [
      ['Dubai', { fajr: 18.2, isha: 18.2 }, { sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 }, 2],
      ['Turkey', { fajr: 18, isha: 17 }, { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 }, 2],
      // Singapore rounds every time up to the next minute.
      ['Singapore', { fajr: 20, isha: 18 }, { dhuhr: 1 }, 3],
      // Tehran sets the sunset prayer when the sun is 4.5 degrees below the horizon.
      ['Tehran', { fajr: 17.7, isha: 14, maghrib: 4.5 }, {}, 2],
    ];
    const places = [MAKKAH, CAIRO, ISTANBUL, KARACHI, JAKARTA, NEW_YORK, SYDNEY];
    const minutes = (first: Date | null, second: Date) => ((first?.getTime() ?? NaN) - second.getTime()) / 60_000;
    let compared = 0;

    for (const location of places) {
      for (const date of DATES) {
        for (const [method, angles, added, tolerance] of cases) {
          const mine = computeDay(location, date, prefs({ method }));
          const other = reference(location.latitude, location.longitude, date, angles, 1);

          for (const name of NAMES) {
            compared += 1;
            expect(Math.abs(minutes(mine.times[name], other[name]) - (added[name] ?? 0)), `${location.name} ${dateKey(date)} ${method} ${name}`).toBeLessThanOrEqual(tolerance);
          }
        }

        // The Moonsighting Committee adds minutes to noon and sunset, and never lets dawn be earlier or the night
        // prayer later than 18 degrees; between those bounds it follows its own table of the seasons.
        const mine = computeDay(location, date, prefs({ method: 'MoonsightingCommittee' }));
        const other = reference(location.latitude, location.longitude, date, { fajr: 18, isha: 18 }, 1);
        const label = `${location.name} ${dateKey(date)} MoonsightingCommittee`;

        expect(Math.abs(minutes(mine.times.sunrise, other.sunrise)), label).toBeLessThanOrEqual(2);
        expect(Math.abs(minutes(mine.times.dhuhr, other.dhuhr) - 5), label).toBeLessThanOrEqual(2);
        expect(Math.abs(minutes(mine.times.asr, other.asr)), label).toBeLessThanOrEqual(2);
        expect(Math.abs(minutes(mine.times.maghrib, other.maghrib) - 3), label).toBeLessThanOrEqual(2);
        expect(minutes(mine.times.fajr, other.fajr), label).toBeGreaterThanOrEqual(-2);
        expect(minutes(mine.times.isha, other.isha), label).toBeLessThanOrEqual(2);
        compared += 6;
      }
    }

    expect(compared).toBe(7 * 7 * (4 * 6 + 6));
  });

  it('agrees with it in London for as long as the sun reaches the angle of the method', () => {
    for (const date of [DATES[0], DATES[1], DATES[3], DATES[4], { year: 2026, month: 5, day: 1 }, { year: 2026, month: 8, day: 15 }] as CivilDate[]) {
      const mine = computeDay(LONDON, date, prefs({ method: 'MuslimWorldLeague' }));
      const other = reference(LONDON.latitude, LONDON.longitude, date, { fajr: 18, isha: 17 }, 1);

      for (const name of NAMES) {
        expect(Math.abs((mine.times[name]?.getTime() ?? NaN) - other[name].getTime()) / 60_000, `${dateKey(date)} ${name}`).toBeLessThanOrEqual(2);
      }
    }
  });

  it('puts the times of a day in their order, everywhere and all year', () => {
    for (const location of [MAKKAH, CAIRO, ISTANBUL, KARACHI, JAKARTA, NEW_YORK, LONDON, SYDNEY]) {
      for (let day = 0; day < 366; day += 7) {
        const date = addDays({ year: 2026, month: 1, day: 1 }, day);
        const { times } = computeDay(location, date, prefs());
        const instants = NAMES.map((name) => times[name]?.getTime() ?? NaN);

        expect(instants.every((value) => Number.isFinite(value)), `${location.name} ${dateKey(date)}`).toBe(true);
        expect([...instants].sort((first, second) => first - second), `${location.name} ${dateKey(date)}`).toEqual(instants);
        // Every time falls on the calendar day asked for, or within a few hours of it for the night prayer of the far north.
        expect(dateKey(civilDate(location.timeZone, times.dhuhr as Date))).toBe(dateKey(date));
      }
    }
  });

  it('gives times where the sun does not set or rise, instead of none', () => {
    for (const date of [{ year: 2026, month: 6, day: 21 }, { year: 2026, month: 12, day: 21 }]) {
      const { times } = computeDay(TROMSO, date, prefs());

      expect(NAMES.every((name) => times[name] instanceof Date)).toBe(true);
    }
  });

  it('sets the night prayer of Umm al-Qura two hours after sunset during Ramadan, and only then', () => {
    const gap = (date: CivilDate, overrides: Partial<PrayerPreferences> = {}, location = MAKKAH) => {
      const { times } = computeDay(location, date, prefs(overrides));

      return ((times.isha as Date).getTime() - (times.maghrib as Date).getTime()) / 60_000;
    };

    // Ramadan 1448 by the Umm al-Qura calendar: 8 February to 8 March 2027.
    expect(hijriMonth({ year: 2027, month: 2, day: 7 })).toBe(8);
    expect(hijriMonth({ year: 2027, month: 2, day: 8 })).toBe(9);
    expect(hijriMonth({ year: 2027, month: 3, day: 8 })).toBe(9);
    expect(hijriMonth({ year: 2027, month: 3, day: 9 })).toBe(10);

    expect(gap({ year: 2027, month: 2, day: 7 })).toBe(90);
    expect(gap({ year: 2027, month: 2, day: 8 })).toBe(120);
    expect(gap({ year: 2027, month: 2, day: 20 })).toBe(120);
    expect(gap({ year: 2027, month: 3, day: 8 })).toBe(120);
    expect(gap({ year: 2027, month: 3, day: 9 })).toBe(90);

    // A visitor whose country began the month a day later than the calendar moves the rule with the date.
    expect(gap({ year: 2027, month: 2, day: 8 }, { hijriAdjustment: -1 })).toBe(90);
    expect(gap({ year: 2027, month: 3, day: 9 }, { hijriAdjustment: -1 })).toBe(120);

    // The rule belongs to Umm al-Qura alone: Qatar keeps ninety minutes, and a method with an angle is untouched.
    expect(gap({ year: 2027, month: 2, day: 20 }, { method: 'Qatar' })).toBe(90);

    const league = (date: CivilDate) => computeDay(MAKKAH, date, prefs({ method: 'MuslimWorldLeague' })).times.isha as Date;
    const reference18 = reference(MAKKAH.latitude, MAKKAH.longitude, { year: 2027, month: 2, day: 20 }, { fajr: 18, isha: 17 }, 1);

    expect(Math.abs(league({ year: 2027, month: 2, day: 20 }).getTime() - reference18.isha.getTime()) / 60_000).toBeLessThanOrEqual(2);
  });

  it('follows the method: the night prayer of Umm al-Qura is ninety minutes after sunset, and the Hanafi afternoon is later', () => {
    const date = { year: 2026, month: 12, day: 30 };
    const makkah = computeDay(MAKKAH, date, prefs());

    expect(effectiveMethod(MAKKAH, prefs())).toBe('UmmAlQura');
    expect(((makkah.times.isha as Date).getTime() - (makkah.times.maghrib as Date).getTime()) / 60_000).toBe(90);

    const standard = computeDay(KARACHI, date, prefs({ asr: 'standard' }));
    const hanafi = computeDay(KARACHI, date, prefs({ asr: 'hanafi' }));

    expect((hanafi.times.asr as Date).getTime()).toBeGreaterThan((standard.times.asr as Date).getTime() + 30 * 60_000);
    expect(hanafi.times.dhuhr).toEqual(standard.times.dhuhr);

    const league = computeDay(CAIRO, date, prefs({ method: 'MuslimWorldLeague' }));
    const egyptian = computeDay(CAIRO, date, prefs({ method: 'Egyptian' }));

    // A larger angle below the horizon is reached earlier before sunrise and later after sunset.
    expect((egyptian.times.fajr as Date).getTime()).toBeLessThan((league.times.fajr as Date).getTime());
    expect((egyptian.times.isha as Date).getTime()).toBeGreaterThan((league.times.isha as Date).getTime());
    expect(egyptian.times.sunrise).toEqual(league.times.sunrise);
  });

  it('starts from the method of the country and from the Muslim World League elsewhere', () => {
    expect(methodForCountry('SA')).toBe('UmmAlQura');
    expect(methodForCountry('eg')).toBe('Egyptian');
    expect(methodForCountry('PK')).toBe('Karachi');
    expect(methodForCountry('TR')).toBe('Turkey');
    expect(methodForCountry('ID')).toBe('Singapore');
    expect(methodForCountry('DE')).toBe('MuslimWorldLeague');
    expect(methodForCountry('')).toBe('MuslimWorldLeague');
    expect(effectiveMethod(CAIRO, prefs({ method: 'Karachi' }))).toBe('Karachi');
  });

  it('does not depend on the time zone of the device', () => {
    const date = { year: 2026, month: 3, day: 8 };
    const results = ['Pacific/Kiritimati', 'America/Los_Angeles', 'Asia/Riyadh', 'UTC'].map((zone) => {
      process.env.TZ = zone;

      return NAMES.map((name) => computeDay(MAKKAH, date, prefs()).times[name]?.toISOString());
    });

    expect(new Set(results.map((times) => times.join('|'))).size).toBe(1);
    expect(formatTime(computeDay(MAKKAH, date, prefs()).times.dhuhr, 'en-US', MAKKAH.timeZone)).toMatch(/^12:\d\d PM$/);
  });

  it('names the calendar day of the place, not of the device', () => {
    const instant = new Date('2026-12-30T22:30:00Z');

    expect(dateKey(civilDate('Asia/Riyadh', instant))).toBe('2026-12-31');
    expect(dateKey(civilDate('America/Los_Angeles', instant))).toBe('2026-12-30');
    expect(dateKey(civilDate('Pacific/Kiritimati', instant))).toBe('2026-12-31');
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({ year: 2027, month: 1, day: 1 });
    expect(addDays({ year: 2028, month: 3, day: 1 }, -1)).toEqual({ year: 2028, month: 2, day: 29 });
  });

  it('shows the clock of the place across a change to and from daylight saving time', () => {
    const before = computeDay(NEW_YORK, { year: 2026, month: 3, day: 7 }, prefs());
    const after = computeDay(NEW_YORK, { year: 2026, month: 3, day: 9 }, prefs());
    const clock = (instant: Date | null) => formatTime(instant, 'en-GB', NEW_YORK.timeZone);

    // The sun moves by a minute in two days; the clock of New York moves by an hour on the night between them.
    expect(clock(before.times.dhuhr)).toMatch(/^12:0\d$/);
    expect(clock(after.times.dhuhr)).toMatch(/^13:0\d$/);
    expect(Math.abs((after.times.dhuhr as Date).getTime() - (before.times.dhuhr as Date).getTime() - 2 * 86_400_000)).toBeLessThan(3 * 60_000);

    const autumnBefore = computeDay(LONDON, { year: 2026, month: 10, day: 24 }, prefs({ method: 'MuslimWorldLeague' }));
    const autumnAfter = computeDay(LONDON, { year: 2026, month: 10, day: 26 }, prefs({ method: 'MuslimWorldLeague' }));

    expect(formatTime(autumnBefore.times.dhuhr, 'en-GB', LONDON.timeZone)).toMatch(/^12:4\d$/);
    expect(formatTime(autumnAfter.times.dhuhr, 'en-GB', LONDON.timeZone)).toMatch(/^11:4\d$/);
  });

  it('knows when a day begins at a place, also where the clock skips midnight', () => {
    const iso = (zone: string, date: CivilDate) => startOfDay(zone, date).toISOString();

    expect(iso('Asia/Riyadh', { year: 2026, month: 12, day: 31 })).toBe('2026-12-30T21:00:00.000Z');
    expect(iso('America/New_York', { year: 2026, month: 7, day: 1 })).toBe('2026-07-01T04:00:00.000Z');
    expect(iso('America/New_York', { year: 2026, month: 12, day: 1 })).toBe('2026-12-01T05:00:00.000Z');
    expect(iso('Pacific/Kiritimati', { year: 2026, month: 6, day: 15 })).toBe('2026-06-14T10:00:00.000Z');
    expect(iso('Pacific/Pago_Pago', { year: 2026, month: 6, day: 15 })).toBe('2026-06-15T11:00:00.000Z');
    // Cairo moves its clocks forward at midnight: 24 April 2026 begins at one o'clock, an hour "late".
    expect(iso('Africa/Cairo', { year: 2026, month: 4, day: 24 })).toBe('2026-04-23T22:00:00.000Z');
    expect(dateKey(civilDate('Africa/Cairo', startOfDay('Africa/Cairo', { year: 2026, month: 4, day: 24 })))).toBe('2026-04-24');
    expect(dateKey(civilDate('Africa/Cairo', new Date(startOfDay('Africa/Cairo', { year: 2026, month: 4, day: 24 }).getTime() - 1000)))).toBe('2026-04-23');
  });

  it('finds the next prayer, which after the night prayer is the dawn prayer of tomorrow', () => {
    const date = { year: 2026, month: 12, day: 30 };
    const today = computeDay(MAKKAH, date, prefs());
    const tomorrow = computeDay(MAKKAH, addDays(date, 1), prefs());
    const yesterday = computeDay(MAKKAH, addDays(date, -1), prefs());
    const at = (name: PrayerName, minutes: number) => new Date((today.times[name] as Date).getTime() + minutes * 60_000);

    expect(nextPrayer(at('fajr', -1), today, tomorrow)).toEqual({ name: 'fajr', at: today.times.fajr });
    // Sunrise is among the times, but what comes after the dawn prayer is the noon prayer.
    expect(nextPrayer(at('fajr', 1), today, tomorrow)).toEqual({ name: 'dhuhr', at: today.times.dhuhr });
    expect(nextPrayer(at('maghrib', 0), today, tomorrow)).toEqual({ name: 'isha', at: today.times.isha });
    expect(nextPrayer(at('isha', 1), today, tomorrow)).toEqual({ name: 'fajr', at: tomorrow.times.fajr });

    expect(currentPrayer(at('asr', 2), yesterday, today, 5 * 60_000)).toEqual({ name: 'asr', at: today.times.asr });
    expect(currentPrayer(at('asr', 6), yesterday, today, 5 * 60_000)).toBeNull();
    expect(currentPrayer(at('sunrise', 1), yesterday, today, 5 * 60_000)).toBeNull();
    // Just after midnight the night prayer of the day before can still be the one announced.
    expect(currentPrayer(new Date((yesterday.times.isha as Date).getTime() + 60_000), yesterday, today, 5 * 60_000)?.name).toBe('isha');
  });

  it('counts down in hours, minutes and seconds and never below zero', () => {
    expect(formatCountdown(3_723_000)).toBe('01:02:03');
    expect(formatCountdown(999)).toBe('00:00:01');
    expect(formatCountdown(0)).toBe('00:00:00');
    expect(formatCountdown(-5000)).toBe('00:00:00');
    expect(formatCountdown(36 * 3_600_000)).toBe('36:00:00');
  });

  it('writes the Gregorian and the Hijri date in the language of the interface', () => {
    const date = { year: 2026, month: 2, day: 18 };

    expect(formatGregorian(date, 'en-GB')).toMatch(/^Wednesday,? 18 February 2026$/);
    // A locale whose own calendar is not the Gregorian one still gets a Gregorian date here.
    expect(formatGregorian(date, 'fa-IR-u-nu-latn')).toContain('2026');
    expect(formatGregorian(date, 'ar-SA-u-nu-latn')).toContain('2026');

    // By the Umm al-Qura calendar the first of Ramadan 1447 is 18 February 2026.
    expect(formatHijri(date, 'en-GB', 0, false)).toMatch(/^1 Ramadan 1447/);
    expect(formatHijri(date, 'en-GB', -1, false)).toMatch(/^29 Sha.?ban 1447/);
    expect(formatHijri(date, 'en-GB', 1, false)).toMatch(/^2 Ramadan 1447/);
    // After sunset the Hijri day is already the next one.
    expect(formatHijri(date, 'en-GB', 0, true)).toMatch(/^2 Ramadan 1447/);
    expect(formatHijri(date, 'ar-u-nu-latn', 0, false)).toContain('رمضان');
    expect(formatHijri(date, 'ar-u-nu-latn', 0, false)).toContain('1447');
  });
});

describe('prayer times in the far north', () => {
  it('uses the middle of the night where the sun never reaches the angle, and the angle itself where it does', () => {
    const summer = computeDay(LONDON, { year: 2026, month: 6, day: 21 }, prefs({ method: 'MuslimWorldLeague' }));
    const sunrise = (summer.times.sunrise as Date).getTime();
    const sunset = (summer.times.maghrib as Date).getTime();
    const night = sunrise + 86_400_000 - sunset;

    // On the longest day the sun stays less than eighteen degrees below the horizon of London all night.
    expect(Math.abs((summer.times.isha as Date).getTime() - (sunset + night / 2)) / 60_000).toBeLessThanOrEqual(3);
    expect(Math.abs(sunrise - (summer.times.fajr as Date).getTime() - night / 2) / 60_000).toBeLessThanOrEqual(3);
  });
});
