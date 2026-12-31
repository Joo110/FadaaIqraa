import { prayerStorage } from './preferences';

/**
 * What happened when the sound was started: it plays; the browser refused because the visitor has not touched the
 * page yet; or it could not be played at all.
 */
export type PlayOutcome = 'playing' | 'blocked' | 'failed';

const LOCK_NAME = 'fadaa-iqraa.adhan';
/** How long the browser gets to start its audio engine before the attempt counts as refused. */
const RESUME_WAIT_MS = 400;
/** The notes of the alert tone, in hertz, and how long each one sounds, in seconds. */
const TONE_NOTES = [392, 523.25, 659.25, 783.99];
const NOTE_SECONDS = 1.1;

type Listener = () => void;

let audio: HTMLAudioElement | null = null;
let context: AudioContext | null = null;
let toneTimer: number | undefined;
let playing = false;
const listeners = new Set<Listener>();

function setPlaying(value: boolean): void {
  if (playing !== value) {
    playing = value;
    listeners.forEach((listener) => listener());
  }
}

function isRefusal(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotAllowedError';
}

/** Plays the recording the platform configured. Rejects for anything but a refusal, so the caller can fall back. */
async function playRecording(url: string): Promise<PlayOutcome> {
  const element = new Audio();

  element.preload = 'auto';
  element.src = url;
  element.addEventListener('ended', () => {
    if (audio === element) {
      audio = null;
      setPlaying(false);
    }
  });

  audio = element;

  try {
    await element.play();
    setPlaying(true);

    return 'playing';
  } catch (error) {
    audio = null;

    if (isRefusal(error)) {
      return 'blocked';
    }

    throw error;
  }
}

/**
 * A short rising tone made by the browser itself. It is what sounds at prayer time until the platform has set the
 * address of an Adhan recording, and when that recording cannot be loaded.
 */
async function playTone(): Promise<PlayOutcome> {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioContextClass) {
    return 'failed';
  }

  const created = new AudioContextClass();

  if (created.state !== 'running') {
    // A browser that wants a touch first leaves the engine suspended; some never settle the promise at all.
    await Promise.race([created.resume().catch(() => undefined), new Promise((resolve) => window.setTimeout(resolve, RESUME_WAIT_MS))]);
  }

  if (created.state !== 'running') {
    void created.close().catch(() => undefined);

    return 'blocked';
  }

  context = created;

  const start = created.currentTime + 0.05;

  TONE_NOTES.forEach((frequency, index) => {
    const oscillator = created.createOscillator();
    const gain = created.createGain();
    const from = start + index * NOTE_SECONDS;

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.exponentialRampToValueAtTime(0.25, from + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + NOTE_SECONDS);
    oscillator.connect(gain).connect(created.destination);
    oscillator.start(from);
    oscillator.stop(from + NOTE_SECONDS + 0.05);
  });

  setPlaying(true);
  toneTimer = window.setTimeout(() => adhanPlayer.stop(), (TONE_NOTES.length * NOTE_SECONDS + 0.3) * 1000);

  return 'playing';
}

export const adhanPlayer = {
  /** Starts the Adhan recording, or the alert tone when there is no recording or it cannot be played. */
  async play(url: string | null): Promise<PlayOutcome> {
    adhanPlayer.stop();

    try {
      if (url) {
        try {
          return await playRecording(url);
        } catch {
          return await playTone();
        }
      }

      return await playTone();
    } catch {
      return 'failed';
    }
  },
  stop(): void {
    window.clearTimeout(toneTimer);

    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio = null;
    }

    if (context) {
      void context.close().catch(() => undefined);
      context = null;
    }

    setPlaying(false);
  },
  isPlaying(): boolean {
    return playing;
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};

/**
 * Says whether this page is the one to play the sound for a prayer. The first page to ask is; every later one, in
 * this tab after a reload or in another tab, is told no. So a prayer is never announced by sound twice.
 */
export async function claimAdhan(key: string): Promise<boolean> {
  const attempt = () => {
    if (prayerStorage.lastAdhan() === key) {
      return false;
    }

    prayerStorage.saveLastAdhan(key);

    return true;
  };

  // The lock makes reading and writing one step across the tabs of the browser.
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    try {
      return await navigator.locks.request(LOCK_NAME, attempt);
    } catch {
      return attempt();
    }
  }

  return attempt();
}
