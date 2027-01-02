import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n/config';
import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';

import { PremiumPlayer } from './PremiumPlayer';
import type { PremiumPlayerProps } from './PremiumPlayer';

const P = arMedia.player;
const FILE = { kind: 'file', url: 'https://media.example.test/2027/01/a1/media.mp4' } as const;
const STREAM = { kind: 'hls', url: 'https://media.example.test/2027/01/a1/stream-1/master.m3u8' } as const;

/** Stands in for hls.js: remembers what the player asked of it and lets a test speak as hls.js does. */
const script = vi.hoisted(() => {
  type Listener = (event: string, data: Record<string, unknown>) => void;

  class FakeHls {
    static instances: FakeHls[] = [];
    static Events = {
      MANIFEST_PARSED: 'manifestParsed',
      LEVEL_SWITCHED: 'levelSwitched',
      AUDIO_TRACKS_UPDATED: 'audioTracksUpdated',
      AUDIO_TRACK_SWITCHED: 'audioTrackSwitched',
      FRAG_BUFFERED: 'fragBuffered',
      ERROR: 'error',
    };
    static ErrorTypes = { NETWORK_ERROR: 'networkError', MEDIA_ERROR: 'mediaError' };

    static isSupported(): boolean {
      return true;
    }

    readonly listeners = new Map<string, Listener>();
    readonly loaded: string[] = [];
    levels: Array<{ height: number; bitrate: number }> = [];
    audioTracks: Array<{ name: string; lang?: string }> = [];
    audioTrack = 0;
    currentLevel = -1;
    startLoads = 0;
    recoveries = 0;
    destroyed = false;

    constructor(readonly settings: unknown) {
      FakeHls.instances.push(this);
    }

    on(event: string, listener: Listener): void {
      this.listeners.set(event, listener);
    }

    loadSource(url: string): void {
      this.loaded.push(url);
    }

    attachMedia(): void {}

    startLoad(): void {
      this.startLoads += 1;
    }

    recoverMediaError(): void {
      this.recoveries += 1;
    }

    swapAudioCodec(): void {}

    destroy(): void {
      this.destroyed = true;
    }

    emit(event: string, data: Record<string, unknown> = {}): void {
      this.listeners.get(event)?.(event, data);
    }
  }

  return { FakeHls };
});

vi.mock('hls.js', () => ({ default: script.FakeHls }));

/** What the browser would know of the video: jsdom plays nothing, so the test says how long it is and where it stands. */
function stage(video: HTMLVideoElement, state: { duration?: number; currentTime?: number; paused?: boolean }) {
  const values = { duration: Number.NaN, currentTime: 0, paused: true, ...state };

  Object.defineProperty(video, 'duration', { configurable: true, get: () => values.duration });
  Object.defineProperty(video, 'paused', { configurable: true, get: () => values.paused });
  Object.defineProperty(video, 'currentTime', {
    configurable: true,
    get: () => values.currentTime,
    set: (next: number) => {
      values.currentTime = next;
    },
  });

  return values;
}

function show(props: Partial<PremiumPlayerProps> = {}) {
  const view = render(
    <I18nextProvider i18n={i18n}>
      <PremiumPlayer source={FILE} title="الحلقة الأولى" {...props} />
    </I18nextProvider>,
  );
  const video = view.container.querySelector('video') as HTMLVideoElement;

  return { ...view, video, user: userEvent.setup() };
}

/** The video is known to the browser: its length is there and playback may begin. */
function ready(video: HTMLVideoElement, duration = 1800) {
  const values = stage(video, { duration });

  fireEvent.loadedMetadata(video);
  fireEvent.canPlay(video);

  return values;
}

async function settle(): Promise<void> {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

/** Lets seconds pass one at a time, as a countdown that sets its next second after each one needs. */
function passSeconds(seconds: number): void {
  for (let second = 0; second < seconds; second += 1) {
    act(() => {
      vi.advanceTimersByTime(1000);
    });
  }
}

describe('the player of recorded videos', () => {
  const play = HTMLMediaElement.prototype.play as ReturnType<typeof vi.fn>;
  const pause = HTMLMediaElement.prototype.pause as ReturnType<typeof vi.fn>;
  const load = HTMLMediaElement.prototype.load as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    script.FakeHls.instances.length = 0;
    play.mockClear();
    pause.mockClear();
    load.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('plays a file with its own controls and says once that playback began', async () => {
    const onPlay = vi.fn();
    const { video, user } = show({ onPlay });

    expect(video).toHaveAttribute('src', FILE.url);
    expect(video).not.toHaveAttribute('controls');
    expect(screen.getByRole('region', { name: `مشغّل الفيديو: الحلقة الأولى` })).toBeInTheDocument();

    const values = ready(video);

    expect(screen.getByRole('slider', { name: P.seek })).toHaveAttribute('max', '1800');
    await user.click(screen.getAllByRole('button', { name: P.play })[0]!);
    expect(play).toHaveBeenCalledTimes(1);

    values.paused = false;
    fireEvent.playing(video);
    fireEvent.playing(video);

    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: P.pause })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: P.pause }));
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('starts where the viewer stopped and offers the beginning instead', async () => {
    const { video, user } = show({ resumeAt: 300 });
    const values = ready(video);

    expect(values.currentTime).toBe(300);
    expect(screen.getByRole('status')).toHaveTextContent(`${P.resumed} 5:00`);

    await user.click(screen.getByRole('button', { name: P.startOver }));

    expect(values.currentTime).toBe(0);
    expect(screen.queryByRole('button', { name: P.startOver })).not.toBeInTheDocument();
  });

  it('does not resume a position at the very start or the very end', () => {
    const early = show({ resumeAt: 4 });

    expect(ready(early.video).currentTime).toBe(0);
    early.unmount();

    const late = show({ resumeAt: 1795 });

    expect(ready(late.video).currentTime).toBe(0);
    expect(screen.queryByRole('button', { name: P.startOver })).not.toBeInTheDocument();
  });

  it('applies a position that arrives after the video is ready, as long as nothing was played', () => {
    const { video, rerender } = show({ resumeAt: undefined });
    const values = ready(video);

    expect(values.currentTime).toBe(0);

    rerender(
      <I18nextProvider i18n={i18n}>
        <PremiumPlayer source={FILE} title="الحلقة الأولى" resumeAt={120} />
      </I18nextProvider>,
    );

    expect(values.currentTime).toBe(120);
  });

  it('reports how far the viewer is while playing, at a pause and when it closes', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T10:00:00Z'));

    const onProgress = vi.fn();
    const { video, unmount } = show({ onProgress });
    const values = ready(video, 600);

    values.paused = false;
    values.currentTime = 12.4;
    fireEvent.timeUpdate(video);
    expect(onProgress).toHaveBeenLastCalledWith(12, 600);

    // Not again within a few seconds of playing…
    vi.setSystemTime(new Date('2027-01-01T10:00:05Z'));
    values.currentTime = 17;
    fireEvent.timeUpdate(video);
    expect(onProgress).toHaveBeenCalledTimes(1);

    // …but at once at a pause,
    values.paused = true;
    values.currentTime = 18.2;
    fireEvent.pause(video);
    expect(onProgress).toHaveBeenLastCalledWith(18, 600);

    // and when the page is left, unless nothing changed since.
    unmount();
    expect(onProgress).toHaveBeenCalledTimes(2);
  });

  it('counts the seconds that were really played and hands them on now and then, at a pause and when it closes', () => {
    vi.useFakeTimers({ toFake: ['Date', 'performance'] });

    const onWatched = vi.fn();
    const { video, unmount } = show({ onWatched });
    const values = ready(video, 600);
    const playFor = (seconds: number) => {
      for (let second = 0; second < seconds; second += 1) {
        vi.advanceTimersByTime(1000);
        values.currentTime += 1;
        fireEvent.timeUpdate(video);
      }
    };

    values.paused = false;
    fireEvent.timeUpdate(video);

    // Nothing is said for the first half minute; then the whole seconds played so far are handed on.
    playFor(29);
    expect(onWatched).not.toHaveBeenCalled();
    playFor(1);
    expect(onWatched).toHaveBeenCalledTimes(1);
    expect(onWatched).toHaveBeenLastCalledWith(30);

    playFor(9);

    // A minute in which the video did not move (a stalled connection, a sleeping tab) counts as a moment, not as a minute.
    vi.advanceTimersByTime(60_000);
    fireEvent.timeUpdate(video);

    // Looking for another position is not watching either.
    fireEvent.seeking(video);
    vi.advanceTimersByTime(5000);
    values.currentTime = 300;
    fireEvent.seeked(video);
    fireEvent.timeUpdate(video);

    values.paused = true;
    fireEvent.pause(video);
    expect(onWatched).toHaveBeenCalledTimes(2);
    expect(onWatched).toHaveBeenLastCalledWith(10);

    // Time spent paused is not counted; what is played afterwards goes with the closing of the player.
    vi.advanceTimersByTime(120_000);
    values.paused = false;
    fireEvent.timeUpdate(video);
    playFor(3);
    unmount();

    expect(onWatched).toHaveBeenCalledTimes(3);
    expect(onWatched).toHaveBeenLastCalledWith(3);
  });

  it('changes the speed from its settings', async () => {
    const { video, user } = show();

    ready(video);
    await user.click(screen.getByRole('button', { name: P.settings }));

    const menu = screen.getByRole('menu', { name: P.settings });

    await user.click(within(menu).getByRole('menuitem', { name: new RegExp(P.speed) }));
    await user.click(within(menu).getByRole('menuitemradio', { name: '1.5×' }));

    expect(video.playbackRate).toBe(1.5);
    expect(within(menu).getByRole('menuitem', { name: new RegExp(`${P.speed}.*1.5×`) })).toBeInTheDocument();

    // The keyboard stays inside the menu: the arrows move between its entries and Escape gives the focus back.
    expect(within(menu).getByRole('menuitem', { name: new RegExp(P.speed) })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(within(menu).getByRole('menuitem', { name: P.shortcuts.title })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: P.settings })).toHaveFocus();
    expect(video.volume).toBe(1);
  });

  it('offers the sizes of a stream and plays the one that is chosen', async () => {
    const { video, user } = show({ source: STREAM });

    await settle();

    const hls = script.FakeHls.instances[0]!;

    expect(hls.loaded).toEqual([STREAM.url]);
    hls.levels = [
      { height: 360, bitrate: 800_000 },
      { height: 720, bitrate: 2_800_000 },
    ];
    act(() => {
      hls.emit('manifestParsed');
      hls.emit('levelSwitched', { level: 0 });
    });
    ready(video);

    await user.click(screen.getByRole('button', { name: P.settings }));

    const menu = screen.getByRole('menu', { name: P.settings });

    expect(within(menu).getByRole('menuitem', { name: new RegExp(`${P.quality}.*360p`) })).toBeInTheDocument();
    await user.click(within(menu).getByRole('menuitem', { name: new RegExp(P.quality) }));
    expect(within(menu).getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual([P.qualityAuto, '720p', '360p']);

    await user.click(within(menu).getByRole('menuitemradio', { name: '720p' }));

    expect(hls.currentLevel).toBe(1);
    expect(within(menu).getByRole('menuitem', { name: new RegExp(`${P.quality}.*720p`) })).toBeInTheDocument();
  });

  it('recovers a stream from a lost connection before giving up, and starts again when asked', async () => {
    vi.useFakeTimers();

    const { video } = show({ source: STREAM });

    await settle();

    const hls = script.FakeHls.instances[0]!;

    hls.levels = [{ height: 360, bitrate: 800_000 }];
    act(() => hls.emit('manifestParsed'));
    ready(video);

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      act(() => hls.emit('error', { fatal: true, type: 'networkError' }));
      act(() => vi.advanceTimersByTime(1500 * attempt));
      expect(hls.startLoads).toBe(attempt);
    }

    expect(screen.queryByText(P.stoppedTitle)).not.toBeInTheDocument();
    act(() => hls.emit('error', { fatal: true, type: 'networkError' }));
    expect(screen.getByText(P.stoppedTitle)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: arCommon.actions.retry }));
    await settle();

    expect(screen.queryByText(P.stoppedTitle)).not.toBeInTheDocument();
    expect(script.FakeHls.instances).toHaveLength(2);
    expect(hls.destroyed).toBe(true);
  });

  it('lists the subtitles and remembers the choice for the next video', async () => {
    const tracks = [
      { languageCode: 'ar', label: 'العربية', kind: 'Subtitles', url: 'https://media.example.test/a1/ar.vtt', isDefault: false },
      { languageCode: 'en', label: 'English', kind: 'Subtitles', url: 'https://media.example.test/a1/en.vtt', isDefault: false },
    ] as const;
    const { video, user, container } = show({ textTracks: tracks });

    ready(video);
    expect(container.querySelectorAll('track')).toHaveLength(2);
    expect(video).toHaveAttribute('crossorigin', 'anonymous');

    await user.click(screen.getByRole('button', { name: P.captions }));

    const menu = screen.getByRole('menu', { name: P.captions });

    expect(within(menu).getByRole('menuitemradio', { name: P.captionsOff })).toHaveAttribute('aria-checked', 'true');
    await user.click(within(menu).getByRole('menuitemradio', { name: 'English' }));

    // The choice closes the menu and gives the focus back to its button; the menu shows it the next time.
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: P.captions })).toHaveFocus();
    expect(JSON.parse(window.localStorage.getItem('fadaa.player') ?? '{}')).toMatchObject({ captions: 'en' });

    await user.click(screen.getByRole('button', { name: P.captions }));
    expect(within(screen.getByRole('menu', { name: P.captions })).getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  });

  it('moves on to the next episode by itself after a countdown that can be cancelled', async () => {
    vi.useFakeTimers();

    const onNavigate = vi.fn();
    const next = { to: '/content/episode-2', title: 'الموسم 1، الحلقة 2 — الهجرة' };
    const { video } = show({ next, previous: null, onNavigate });
    const values = ready(video, 600);

    values.currentTime = 600;
    fireEvent.ended(video);

    expect(screen.getByText(P.upNext)).toBeInTheDocument();
    expect(screen.getByText(next.title)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('8');

    passSeconds(3);
    expect(screen.getByRole('status')).toHaveTextContent('5');

    fireEvent.click(screen.getByRole('button', { name: arCommon.actions.cancel }));
    passSeconds(10);
    expect(onNavigate).not.toHaveBeenCalled();

    // The viewer can still go on by hand, or the countdown runs out the next time.
    fireEvent.click(screen.getByRole('button', { name: P.playNext }));
    expect(onNavigate).toHaveBeenLastCalledWith('/content/episode-2', false);

    fireEvent.ended(video);
    passSeconds(8);
    expect(onNavigate).toHaveBeenLastCalledWith('/content/episode-2', true);
  });

  it('waits at the end when the viewer switched the automatic next episode off', async () => {
    const onNavigate = vi.fn();
    const { video, user } = show({ next: { to: '/content/episode-2', title: 'الحلقة 2' }, onNavigate });
    const values = ready(video, 600);

    await user.click(screen.getByRole('button', { name: P.settings }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: P.autoplayNext }));
    expect(JSON.parse(window.localStorage.getItem('fadaa.player') ?? '{}')).toMatchObject({ autoplayNext: false });
    await user.keyboard('{Escape}');

    values.currentTime = 600;
    fireEvent.ended(video);

    expect(screen.getByText(P.upNext)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: P.replay })).toBeInTheDocument();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('offers to watch again at the end of a video that has nothing after it', async () => {
    const { video, user } = show();
    const values = ready(video, 600);

    values.currentTime = 600;
    fireEvent.ended(video);
    await user.click(screen.getByRole('button', { name: P.replay }));

    expect(values.currentTime).toBe(0);
    expect(play).toHaveBeenCalled();
    expect(screen.queryByRole('menuitemcheckbox', { name: P.autoplayNext })).not.toBeInTheDocument();
  });

  it('is driven from the keyboard', () => {
    const onTheatreChange = vi.fn();
    const { video } = show({ onTheatreChange });
    const values = ready(video, 600);
    const region = screen.getByRole('region');

    fireEvent.keyDown(region, { key: 'k' });
    expect(play).toHaveBeenCalledTimes(1);

    values.currentTime = 100;
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(values.currentTime).toBe(105);
    fireEvent.keyDown(region, { key: 'j' });
    expect(values.currentTime).toBe(95);
    fireEvent.keyDown(region, { key: '5' });
    expect(values.currentTime).toBe(300);
    fireEvent.keyDown(region, { key: 'End' });
    expect(values.currentTime).toBe(600);

    fireEvent.keyDown(region, { key: 'm' });
    expect(video.muted).toBe(true);
    fireEvent.keyDown(region, { key: 'ArrowUp' });
    expect(video.muted).toBe(false);
    expect(video.volume).toBeCloseTo(0.05);

    fireEvent.keyDown(region, { key: '>' });
    expect(video.playbackRate).toBe(1.25);

    fireEvent.keyDown(region, { key: 't' });
    expect(onTheatreChange).toHaveBeenLastCalledWith(true);

    // A key pressed with Ctrl belongs to the browser, and typing in a slider moves the slider.
    fireEvent.keyDown(region, { key: 'k', ctrlKey: true });
    fireEvent.keyDown(screen.getByRole('slider', { name: P.seek }), { key: 'k' });
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('gives up on a file that cannot be loaded after trying again, and says so', () => {
    vi.useFakeTimers();

    const { video } = show();

    stage(video, { currentTime: 40 });
    fireEvent.error(video);
    act(() => vi.advanceTimersByTime(1500));
    fireEvent.error(video);
    act(() => vi.advanceTimersByTime(3000));
    expect(load).toHaveBeenCalledTimes(3);
    expect(screen.queryByText(P.stoppedTitle)).not.toBeInTheDocument();

    fireEvent.error(video);

    expect(screen.getByText(P.stoppedTitle)).toBeInTheDocument();
    expect(screen.getByText(P.stoppedBody)).toBeInTheDocument();
  });
});
