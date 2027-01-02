import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { adhanPlayer, claimAdhan } from './adhanPlayer';
import type { PlayOutcome } from './adhanPlayer';
import { addDays, civilDate, computeDay, currentPrayer, effectiveMethod, nextPrayer, startOfDay } from './calculation';
import type { PrayerMoment } from './calculation';
import type { City } from './locations';
import { browserTimeZone, guessFromTimeZone, loadCities, locationFromCity, locationFromPosition } from './locations';
import { prayerStorage } from './preferences';
import type { CivilDate, MethodId, PrayerDay, PrayerLocation, PrayerPreferences } from './prayer.types';

/** How long after its time a prayer is announced on the bar. */
export const ANNOUNCEMENT_MS = 5 * 60_000;
/** The sound starts only at the time itself: a page opened later than this announces without sound. */
export const ADHAN_START_MS = 90_000;
/** A safety net under the exact timers: a device that slept wakes up to the right state within this time. */
const RECHECK_MS = 30_000;
const GEOLOCATION_TIMEOUT_MS = 15_000;
const GEOLOCATION_MAX_AGE_MS = 6 * 3_600_000;

export type LocateOutcome = 'found' | 'denied' | 'unavailable' | 'unsupported';

export interface PrayerSnapshot {
  location: PrayerLocation;
  date: CivilDate;
  today: PrayerDay;
  method: MethodId;
  next: PrayerMoment | null;
  /** The prayer whose time has just come, for as long as the bar announces it. */
  current: PrayerMoment | null;
  afterMaghrib: boolean;
}

export interface PrayerTimesState {
  /** `null` until a place is known: a browser without a usable time zone, before the visitor chose a city. */
  snapshot: PrayerSnapshot | null;
  location: PrayerLocation | null;
  preferences: PrayerPreferences;
  locating: boolean;
  /** True when the browser refused to start the sound for the prayer being announced. */
  adhanBlocked: boolean;
  adhanPlaying: boolean;
  /** Whether the platform set an Adhan recording; without one an alert tone is what sounds. */
  hasRecording: boolean;
  updatePreferences: (patch: Partial<PrayerPreferences>) => void;
  chooseCity: (city: City) => void;
  locate: () => Promise<LocateOutcome>;
  playAdhan: () => Promise<PlayOutcome>;
  stopAdhan: () => void;
}

function initialLocation(): PrayerLocation | null {
  return prayerStorage.location() ?? guessFromTimeZone();
}

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: GEOLOCATION_TIMEOUT_MS, maximumAge: GEOLOCATION_MAX_AGE_MS });
  });
}

function adhanKey(location: PrayerLocation, moment: PrayerMoment): string {
  return `${moment.name}@${moment.at.toISOString()}@${location.latitude},${location.longitude}`;
}

/**
 * The prayer times of the visitor's place, kept current without ticking: the state changes at the moments that
 * matter (a prayer time, the end of its announcement, midnight at the place) and when the page comes back to the
 * front. The second-by-second countdown is drawn by a component of its own.
 */
export function usePrayerTimes(adhanUrl: string | null): PrayerTimesState {
  const [location, setLocation] = useState<PrayerLocation | null>(initialLocation);
  const [preferences, setPreferences] = useState<PrayerPreferences>(() => prayerStorage.preferences());
  const [round, setRound] = useState(0);
  const [locating, setLocating] = useState(false);
  const [blockedFor, setBlockedFor] = useState<string | null>(null);
  const adhanPlaying = useSyncExternalStore(adhanPlayer.subscribe, adhanPlayer.isPlaying, adhanPlayer.isPlaying);
  const refreshed = useRef(false);

  const snapshot = useMemo<PrayerSnapshot | null>(() => {
    if (!location) {
      return null;
    }

    const now = new Date();
    const date = civilDate(location.timeZone, now);
    const today = computeDay(location, date, preferences);
    const yesterday = computeDay(location, addDays(date, -1), preferences);
    const tomorrow = computeDay(location, addDays(date, 1), preferences);
    const maghrib = today.times.maghrib;

    return {
      location,
      date,
      today,
      method: effectiveMethod(location, preferences),
      next: nextPrayer(now, today, tomorrow),
      current: currentPrayer(now, yesterday, today, ANNOUNCEMENT_MS),
      afterMaghrib: maghrib !== null && now.getTime() >= maghrib.getTime(),
    };
    // `round` is what moves the clock forward: the snapshot is taken again whenever it changes. Of the
    // preferences only the method and the afternoon rule change the times.
  }, [location, preferences.method, preferences.asr, round]);

  // Wakes up exactly at the next moment that changes what the bar shows.
  useEffect(() => {
    if (!snapshot) {
      return undefined;
    }

    const now = Date.now();
    const moments = [
      snapshot.next?.at.getTime(),
      snapshot.current ? snapshot.current.at.getTime() + ANNOUNCEMENT_MS : undefined,
      snapshot.today.times.maghrib?.getTime(),
      // Midnight at the place: the date and the six times of the new day.
      startOfDay(snapshot.location.timeZone, addDays(snapshot.date, 1)).getTime(),
    ].filter((value): value is number => value !== undefined && value > now);
    const wait = Math.min(RECHECK_MS, ...moments.map((moment) => moment - now + 50));
    const timer = window.setTimeout(() => setRound((value) => value + 1), Math.max(250, wait));

    return () => window.clearTimeout(timer);
  }, [snapshot]);

  // A page that was in the background catches up at once; a guessed place follows the zone of the device.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }

      setLocation((current) => {
        if (current && current.source !== 'guess') {
          return current;
        }

        const zone = browserTimeZone();

        return current && current.timeZone === zone ? current : (guessFromTimeZone(zone) ?? current);
      });
      setRound((value) => value + 1);
    };

    document.addEventListener('visibilitychange', onVisible);

    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const applyLocation = useCallback((next: PrayerLocation) => {
    prayerStorage.saveLocation(next);
    setLocation(next);
  }, []);

  const locate = useCallback(async (): Promise<LocateOutcome> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return 'unsupported';
    }

    setLocating(true);

    try {
      const [found, cities, { withGovernorate }] = await Promise.all([position(), loadCities(), import('./Governorates')]);
      const { latitude, longitude } = found.coords;

      applyLocation(withGovernorate(locationFromPosition(cities, latitude, longitude), latitude, longitude));

      return 'found';
    } catch (error) {
      return typeof error === 'object' && error !== null && (error as GeolocationPositionError).code === 1 ? 'denied' : 'unavailable';
    } finally {
      setLocating(false);
    }
  }, [applyLocation]);

  // On arrival the browser asks the visitor once whether the site may know their position; where they allowed it,
  // the place is then kept current without asking. A refusal, and a city the visitor chose themselves, are respected.
  useEffect(() => {
    if (refreshed.current || location?.source === 'chosen' || typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return;
    }

    refreshed.current = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (status.state === 'granted' || (status.state === 'prompt' && location?.source !== 'device')) {
          void locate();
        }
      })
      .catch(() => undefined);
  }, [location?.source, locate]);

  const updatePreferences = useCallback((patch: Partial<PrayerPreferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch };

      prayerStorage.savePreferences(next);

      return next;
    });
  }, []);

  const chooseCity = useCallback((city: City) => applyLocation(locationFromCity(city)), [applyLocation]);

  const current = snapshot?.current ?? null;
  const currentKey = current && location ? adhanKey(location, current) : null;

  // The sound, once for every prayer, in one tab only, and only at the time itself.
  useEffect(() => {
    if (!current || !currentKey || !preferences.adhan || preferences.muted || Date.now() - current.at.getTime() > ADHAN_START_MS) {
      return;
    }

    let cancelled = false;

    void claimAdhan(currentKey).then(async (mine) => {
      if (!mine || cancelled) {
        return;
      }

      const outcome = await adhanPlayer.play(adhanUrl);

      if (outcome === 'blocked' && !cancelled) {
        setBlockedFor(currentKey);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [current, currentKey, preferences.adhan, preferences.muted, adhanUrl]);

  // Silencing takes effect at once, also on a sound that is already playing.
  useEffect(() => {
    if (preferences.muted || !preferences.adhan) {
      adhanPlayer.stop();
    }
  }, [preferences.muted, preferences.adhan]);

  useEffect(() => () => adhanPlayer.stop(), []);

  const playAdhan = useCallback(async () => {
    const outcome = await adhanPlayer.play(adhanUrl);

    if (outcome !== 'blocked') {
      setBlockedFor(null);
    }

    return outcome;
  }, [adhanUrl]);

  const stopAdhan = useCallback(() => adhanPlayer.stop(), []);

  return {
    snapshot,
    location,
    preferences,
    locating,
    adhanBlocked: blockedFor !== null && blockedFor === currentKey,
    adhanPlaying,
    hasRecording: adhanUrl !== null,
    updatePreferences,
    chooseCity,
    locate,
    playAdhan,
    stopAdhan,
  };
}