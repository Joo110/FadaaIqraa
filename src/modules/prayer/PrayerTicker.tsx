import { Bell, BellOff, MapPin, Pause, Play, Settings2, Square, Volume2 } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { cn } from '@/shared/utils/cn';

import { formatCountdown, formatGregorian, formatHijri, formatTime } from './calculation';
import { usePlaceLabel } from './placeLabel';
import { PRAYER_NAMES } from './prayer.types';
import type { PrayerName } from './prayer.types';
import { usePrayerTimes } from './usePrayerTimes';
import type { PrayerSnapshot, PrayerTimesState } from './usePrayerTimes';

/** What the bar draws: the times of the place, and the visitor's adjustment of the Hijri date. */
type BarSnapshot = PrayerSnapshot & { hijriAdjustment: number };

const PrayerSettingsDialog = lazy(() => import('./PrayerSettingsDialog').then((module) => ({ default: module.PrayerSettingsDialog })));

/** The speed of the bar, in pixels a second: slow enough to read a time as it passes. */
const SCROLL_SPEED = 42;
const SHORTEST_ROUND_SECONDS = 18;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export const ADHAN_SETTING = 'prayer.adhanAudioUrl';
export const TICKER_SETTING = 'prayer.tickerEnabled';

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const query = window.matchMedia(REDUCED_MOTION);
    const onChange = () => setReduced(query.matches);

    query.addEventListener('change', onChange);

    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/** The time left until an instant, redrawn every second. Nothing else on the page is redrawn with it. */
function Countdown({ target }: { target: Date }) {
  const [text, setText] = useState(() => formatCountdown(target.getTime() - Date.now()));

  useEffect(() => {
    const update = () => setText(formatCountdown(target.getTime() - Date.now()));
    let timer: number | undefined;

    const start = () => {
      update();
      window.clearInterval(timer);
      timer = window.setInterval(update, 1000);
    };
    const onVisibility = () => {
      // A page nobody looks at does not count; it shows the right time again the moment it is looked at.
      if (document.visibilityState === 'visible') {
        start();
      } else {
        window.clearInterval(timer);
      }
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [target]);

  return (
    <span dir="ltr" data-testid="prayer-countdown" className="font-bold tabular-nums text-gold-on-primary">
      {text}
    </span>
  );
}

function BarButton({ label, pressed, onClick, children, className }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15', className)}
    >
      {children}
    </button>
  );
}

function Times({ snapshot, hidden }: { snapshot: BarSnapshot; hidden?: boolean }) {
  const { t } = useTranslation('common');
  const { locale } = useCurrentLanguage();
  const placeLabel = usePlaceLabel();
  const { location, date, today, next, current, afterMaghrib, hijriAdjustment } = snapshot;
  const marked: PrayerName | null = current?.name ?? next?.name ?? null;

  return (
    <ul aria-hidden={hidden} className="flex shrink-0 items-center gap-x-5 pe-10 text-sm font-semibold">
      {/* On a narrow screen the button at the start is an icon alone, and the name of the place travels with the times. */}
      <li aria-hidden="true" className="whitespace-nowrap font-bold text-white sm:hidden">
        {placeLabel(location)}
      </li>
      <li className="whitespace-nowrap text-gold-on-primary">
        <span className="sr-only">{t('prayer.hijriDate')}: </span>
        {formatHijri(date, locale, hijriAdjustment, afterMaghrib)}
      </li>
      <li className="whitespace-nowrap text-on-deep-muted">
        <span className="sr-only">{t('prayer.gregorianDate')}: </span>
        {formatGregorian(date, locale)}
      </li>
      {PRAYER_NAMES.map((name) => (
        <li
          key={name}
          data-prayer={name}
          data-next={marked === name ? 'true' : undefined}
          className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5', marked === name ? 'bg-gold text-deep' : 'text-white')}
        >
          <span className={marked === name ? undefined : 'text-on-deep-muted'}>{t(`prayer.names.${name}`)}</span>
          <span className="tabular-nums">{formatTime(today.times[name], locale, location.timeZone)}</span>
        </li>
      ))}
    </ul>
  );
}

/** The moving part: it scrolls when its content is wider than the bar, and stands still when everything fits. */
function Scroller({ snapshot, paused }: { snapshot: BarSnapshot; paused: boolean }) {
  const { t } = useTranslation('common');
  const reducedMotion = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState<{ needed: boolean; width: number }>({ needed: false, width: 0 });

  useLayoutEffect(() => {
    const view = viewport.current;
    const content = track.current?.firstElementChild as HTMLElement | null;

    if (!view || !content) {
      return undefined;
    }

    const measure = () => {
      const width = content.scrollWidth;
      const needed = width > view.clientWidth + 1;

      setOverflow((current) => (current.needed === needed && current.width === width ? current : { needed, width }));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(measure);

    observer.observe(view);
    observer.observe(content);

    return () => observer.disconnect();
  }, [snapshot]);

  const moving = overflow.needed && !paused && !reducedMotion;
  const style = { '--prayer-round': `${Math.max(SHORTEST_ROUND_SECONDS, Math.round(overflow.width / SCROLL_SPEED))}s` } as CSSProperties;

  return (
    <div
      ref={viewport}
      // Standing still, the bar can be moved by hand or with the arrow keys; it is then a region to scroll.
      tabIndex={overflow.needed && !moving ? 0 : undefined}
      role="group"
      aria-label={t('prayer.times')}
      data-moving={moving ? 'true' : 'false'}
      // `relative`: the labels for screen readers inside the track are placed absolutely; without a positioned
      // ancestor here they would escape the clipping of this box and widen the page when the track stands still.
      className={cn('prayer-viewport relative min-w-0 flex-1', moving ? 'overflow-hidden' : 'overflow-x-auto', !overflow.needed && 'flex justify-center')}
    >
      <div ref={track} className="prayer-track flex w-max items-center" data-moving={moving ? 'true' : 'false'} style={style}>
        <Times snapshot={snapshot} />
        {moving ? <Times snapshot={snapshot} hidden /> : null}
      </div>
    </div>
  );
}

function Status({ state, snapshot }: { state: PrayerTimesState; snapshot: BarSnapshot }) {
  const { t } = useTranslation('common');
  const { current, next } = snapshot;

  if (current) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <p role="status" className="prayer-now inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-gold px-3 py-1 text-sm font-bold text-deep">
          <Bell aria-hidden="true" className="size-4" />
          {t('prayer.now', { prayer: t(`prayer.names.${current.name}`) })}
        </p>
        {state.adhanBlocked ? (
          <button
            type="button"
            onClick={() => void state.playAdhan()}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-gold px-3 text-sm font-bold text-gold-on-primary hover:bg-white/10 hover:text-white"
          >
            <Volume2 aria-hidden="true" className="size-4" />
            {t('prayer.playAdhan')}
          </button>
        ) : null}
        {state.adhanPlaying ? (
          <BarButton label={t('prayer.stopAdhan')} onClick={state.stopAdhan}>
            <Square aria-hidden="true" className="size-4 fill-current" />
          </BarButton>
        ) : null}
      </div>
    );
  }

  if (!next) {
    return null;
  }

  return (
    <p className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold text-white">
      {/* A narrow screen shows the time left alone: the prayer it counts to is the one marked among the times. */}
      <span className="max-md:sr-only">{t('prayer.until', { prayer: t(`prayer.names.${next.name}`) })}</span>
      <Countdown target={next.at} />
    </p>
  );
}

function TickerBar({ adhanUrl }: { adhanUrl: string | null }) {
  const { t } = useTranslation('common');
  const state = usePrayerTimes(adhanUrl);
  const placeLabel = usePlaceLabel();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { preferences, location } = state;
  const snapshot = useMemo<BarSnapshot | null>(
    () => (state.snapshot ? { ...state.snapshot, hijriAdjustment: preferences.hijriAdjustment } : null),
    [state.snapshot, preferences.hijriAdjustment],
  );

  return (
    <section aria-label={t('prayer.title')} data-testid="prayer-ticker" className="prayer-bar border-y border-gold/50 bg-primary text-white">
      <div className="container-page flex h-11 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title={t('prayer.changeLocation')}
          className="group inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-bold text-white hover:bg-white/15 sm:max-w-64"
        >
          <MapPin aria-hidden="true" className="size-4 shrink-0 text-gold" />
          <span className={cn('truncate', snapshot && 'max-sm:sr-only')}>
            <span className="sr-only">{t('prayer.changeLocation')}: </span>
            {location ? placeLabel(location) : t('prayer.chooseCity')}
          </span>
          {location?.source === 'guess' ? (
            <span className="shrink-0 rounded-full border border-gold/60 px-1.5 text-xs font-semibold text-gold-on-primary group-hover:text-white max-md:hidden">{t('prayer.approximate')}</span>
          ) : null}
        </button>

        {snapshot ? (
          <>
            <Scroller snapshot={snapshot} paused={preferences.paused} />
            <Status state={state} snapshot={snapshot} />
          </>
        ) : (
          <p className="min-w-0 flex-1 truncate text-sm text-on-deep-muted">{t('prayer.needsCity')}</p>
        )}

        <div className="flex shrink-0 items-center">
          {snapshot ? (
            <BarButton
              label={t(preferences.paused ? 'prayer.resume' : 'prayer.pause')}
              pressed={preferences.paused}
              onClick={() => state.updatePreferences({ paused: !preferences.paused })}
              className="motion-reduce:hidden"
            >
              {preferences.paused ? <Play aria-hidden="true" className="size-4 rtl:-scale-x-100" /> : <Pause aria-hidden="true" className="size-4" />}
            </BarButton>
          ) : null}
          {preferences.adhan ? (
            <BarButton label={t(preferences.muted ? 'prayer.unmute' : 'prayer.mute')} pressed={preferences.muted} onClick={() => state.updatePreferences({ muted: !preferences.muted })}>
              {preferences.muted ? <BellOff aria-hidden="true" className="size-4" /> : <Bell aria-hidden="true" className="size-4" />}
            </BarButton>
          ) : null}
          <BarButton label={t('prayer.settings')} onClick={() => setSettingsOpen(true)} className="max-sm:hidden">
            <Settings2 aria-hidden="true" className="size-4" />
          </BarButton>
        </div>
      </div>
      {settingsOpen ? (
        <Suspense fallback={null}>
          <PrayerSettingsDialog state={state} onClose={() => setSettingsOpen(false)} />
        </Suspense>
      ) : null}
    </section>
  );
}

/**
 * The prayer times bar under the main menu: the place, the Hijri and the Gregorian date, the six times of the day
 * and the time left until the next prayer. The platform can switch it off in its settings.
 */
export function PrayerTicker() {
  const settings = usePublicSettings();
  const values = settings.data?.values;

  // The bar waits for the settings, so it never appears for a moment on a platform that switched it off.
  if (!values || values[TICKER_SETTING] === 'false') {
    return null;
  }

  return <TickerBar adhanUrl={values[ADHAN_SETTING]?.trim() || null} />;
}
