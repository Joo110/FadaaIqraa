import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n/config';
import arMedia from '@/i18n/locales/ar/media.json';

import { VideoPlayer } from './VideoPlayer';

const STREAM = 'https://api.example.test/api/v1/live/b1/index.m3u8?v=abc';
const P = arMedia.player;

/** Stands in for hls.js: remembers what the player asked of it and lets a test report errors the way hls.js does. */
const script = vi.hoisted(() => {
  type Listener = (event: string, data: { fatal: boolean; type: string }) => void;

  class FakeHls {
    static supported = true;
    static instances: FakeHls[] = [];
    static Events = { FRAG_BUFFERED: 'hlsFragBuffered', ERROR: 'hlsError' };
    static ErrorTypes = { NETWORK_ERROR: 'networkError', MEDIA_ERROR: 'mediaError' };

    static isSupported(): boolean {
      return FakeHls.supported;
    }

    readonly listeners = new Map<string, Listener>();
    readonly loaded: string[] = [];
    attached: unknown = null;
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

    attachMedia(media: unknown): void {
      this.attached = media;
    }

    recoverMediaError(): void {
      this.recoveries += 1;
    }

    destroy(): void {
      this.destroyed = true;
    }

    emit(event: string, data: { fatal: boolean; type: string } = { fatal: false, type: '' }): void {
      this.listeners.get(event)?.(event, data);
    }
  }

  return { FakeHls };
});

vi.mock('hls.js', () => ({ default: script.FakeHls }));

function show(live: boolean) {
  const view = render(
    <I18nextProvider i18n={i18n}>
      <VideoPlayer url={STREAM} title="بث الاختبار" live={live} />
    </I18nextProvider>,
  );

  return { ...view, video: view.container.querySelector('video') as HTMLVideoElement };
}

/** Lets the dynamic import of hls.js and what follows it finish. */
async function settle(): Promise<void> {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

function asBrowser(vendor: string, playsHls: boolean): void {
  vi.spyOn(window.navigator, 'vendor', 'get').mockReturnValue(vendor);
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockImplementation((type: string) => (playsHls && type === 'application/vnd.apple.mpegurl' ? 'maybe' : ''));
}

describe('player of a stream', () => {
  const load = HTMLMediaElement.prototype.load as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    script.FakeHls.instances.length = 0;
    script.FakeHls.supported = true;
    load.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('in a browser that plays HLS itself (Safari, every browser of an iPhone or iPad)', () => {
    beforeEach(() => {
      asBrowser('Apple Computer, Inc.', true);
    });

    it('hands the stream to the browser, inline and with its own controls', () => {
      const { video } = show(true);

      expect(video).toHaveAttribute('src', STREAM);
      expect(video).toHaveAttribute('playsinline');
      expect(video).toHaveAttribute('controls');
      expect(load).toHaveBeenCalledTimes(1);
      expect(script.FakeHls.instances).toHaveLength(0);
    });

    it('asks for a live stream again after an error instead of giving up, and resumes when it was playing', async () => {
      vi.useFakeTimers();
      script.FakeHls.supported = false;

      const { video } = show(true);
      const play = HTMLMediaElement.prototype.play as ReturnType<typeof vi.fn>;

      play.mockClear();
      Object.defineProperty(video, 'paused', { configurable: true, value: false });
      fireEvent.error(video);

      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();
      expect(load).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2600);
      });

      expect(load).toHaveBeenCalledTimes(2);
      expect(play).toHaveBeenCalledTimes(1);
      expect(video).toHaveAttribute('src', STREAM);
      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();
    });

    it('gives up only after a dozen attempts in a row, and starts counting again once the picture moves', async () => {
      vi.useFakeTimers();
      script.FakeHls.supported = false;

      const { video } = show(true);
      const failOnce = async () => {
        fireEvent.error(video);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(2600);
        });
      };

      // Two failures make the player look for hls.js, which this browser cannot run: it carries on by itself.
      await failOnce();
      await failOnce();

      for (let attempt = 0; attempt < 6; attempt += 1) {
        await failOnce();
      }

      Object.defineProperty(video, 'currentTime', { configurable: true, value: 12 });
      fireEvent.timeUpdate(video);

      for (let attempt = 0; attempt < 12; attempt += 1) {
        await failOnce();
        expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();
      }

      fireEvent.error(video);

      expect(screen.getByText(P.unavailableTitle)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: new RegExp(P.openSource) })).toHaveAttribute('href', STREAM);
    });

    it('lets hls.js take over when the browser cannot play what the stream carries', async () => {
      vi.useFakeTimers();

      const { video } = show(true);

      fireEvent.error(video);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2600);
      });

      expect(script.FakeHls.instances).toHaveLength(0);

      fireEvent.error(video);
      vi.useRealTimers();
      await settle();

      await waitFor(() => expect(script.FakeHls.instances).toHaveLength(1));
      expect(script.FakeHls.instances[0]?.loaded).toEqual([STREAM]);
      expect(script.FakeHls.instances[0]?.attached).toBe(video);
      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();
    });

    it('tries hls.js at the first error of a recording, and says that it cannot be played when that fails too', async () => {
      script.FakeHls.supported = false;

      const { video } = show(false);

      fireEvent.error(video);
      await settle();

      await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();

      fireEvent.error(video);

      expect(screen.getByText(P.unavailableTitle)).toBeInTheDocument();
    });
  });

  describe('in other browsers', () => {
    beforeEach(() => {
      asBrowser('Google Inc.', false);
    });

    it('plays through hls.js, close to the newest part of a live stream', async () => {
      const { video } = show(true);

      await settle();
      await waitFor(() => expect(script.FakeHls.instances).toHaveLength(1));

      const hls = script.FakeHls.instances[0];

      expect(hls?.settings).toMatchObject({ liveSyncDurationCount: 2 });
      expect(hls?.loaded).toEqual([STREAM]);
      expect(hls?.attached).toBe(video);
      expect(video).not.toHaveAttribute('src');
    });

    it('puts a live stream back on its feet when the browser could not decode a part of it', async () => {
      const { video } = show(true);

      await settle();
      await waitFor(() => expect(script.FakeHls.instances).toHaveLength(1));
      fireEvent.error(video);

      expect(script.FakeHls.instances[0]?.recoveries).toBe(1);
      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();
    });

    it('asks for a live stream again after a failure of the network, a dozen times before it gives up', async () => {
      show(true);
      await settle();
      await waitFor(() => expect(script.FakeHls.instances).toHaveLength(1));

      const hls = script.FakeHls.instances[0] as InstanceType<typeof script.FakeHls>;

      vi.useFakeTimers();

      for (let attempt = 1; attempt <= 12; attempt += 1) {
        act(() => hls.emit(script.FakeHls.Events.ERROR, { fatal: true, type: script.FakeHls.ErrorTypes.NETWORK_ERROR }));
        await act(async () => {
          await vi.advanceTimersByTimeAsync(2600);
        });
        expect(hls.loaded).toHaveLength(attempt + 1);
      }

      // A part that arrives means that the stream is back: the count starts again.
      act(() => hls.emit(script.FakeHls.Events.FRAG_BUFFERED));
      act(() => hls.emit(script.FakeHls.Events.ERROR, { fatal: true, type: script.FakeHls.ErrorTypes.NETWORK_ERROR }));

      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();

      act(() => hls.emit(script.FakeHls.Events.ERROR, { fatal: false, type: script.FakeHls.ErrorTypes.NETWORK_ERROR }));

      for (let attempt = 0; attempt < 11; attempt += 1) {
        act(() => hls.emit(script.FakeHls.Events.ERROR, { fatal: true, type: script.FakeHls.ErrorTypes.NETWORK_ERROR }));
      }

      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();

      act(() => hls.emit(script.FakeHls.Events.ERROR, { fatal: true, type: script.FakeHls.ErrorTypes.NETWORK_ERROR }));

      expect(screen.getByText(P.unavailableTitle)).toBeInTheDocument();
      expect(hls.destroyed).toBe(true);
    });

    it('does not keep trying a recording that cannot be played', async () => {
      const { video } = show(false);

      await settle();
      await waitFor(() => expect(script.FakeHls.instances).toHaveLength(1));
      expect(script.FakeHls.instances[0]?.settings).toBeUndefined();
      fireEvent.error(video);

      expect(screen.getByText(P.unavailableTitle)).toBeInTheDocument();
    });

    it('says that the stream cannot be played where neither hls.js nor the browser can play it', async () => {
      script.FakeHls.supported = false;
      show(true);
      await settle();

      expect(await screen.findByText(P.unavailableTitle)).toBeInTheDocument();
    });

    it('leaves the stream to a browser that plays HLS itself when hls.js cannot run there', async () => {
      script.FakeHls.supported = false;
      vi.restoreAllMocks();
      asBrowser('Google Inc.', true);

      const { video } = show(true);

      await settle();
      await waitFor(() => expect(video).toHaveAttribute('src', STREAM));
      expect(screen.queryByText(P.unavailableTitle)).not.toBeInTheDocument();
    });

    it('offers the way back to a viewer who fell behind a live stream, and never on a recording', async () => {
      const { video } = show(true);
      let position = 95;

      await settle();
      Object.defineProperty(video, 'seekable', { configurable: true, get: () => ({ length: 1, start: () => 0, end: () => 100 }) });
      Object.defineProperty(video, 'currentTime', {
        configurable: true,
        get: () => position,
        set: (next: number) => {
          position = next;
        },
      });

      fireEvent.timeUpdate(video);
      expect(screen.queryByRole('button', { name: arMedia.live.backToLive })).not.toBeInTheDocument();

      position = 40;
      fireEvent.timeUpdate(video);
      fireEvent.click(screen.getByRole('button', { name: arMedia.live.backToLive }));

      // The place a viewer who has just joined would get: a few seconds before the very end.
      expect(position).toBe(96);
      expect(screen.queryByRole('button', { name: arMedia.live.backToLive })).not.toBeInTheDocument();
    });

    it('does not offer a way back to live on a recording', async () => {
      const { video } = show(false);

      await settle();
      Object.defineProperty(video, 'seekable', { configurable: true, get: () => ({ length: 1, start: () => 0, end: () => 100 }) });
      fireEvent.timeUpdate(video);

      expect(screen.queryByRole('button', { name: arMedia.live.backToLive })).not.toBeInTheDocument();
    });
  });
});
