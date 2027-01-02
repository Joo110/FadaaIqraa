/**
 * What a viewer set on the player and expects to find again on the next video: the volume, whether subtitles are on
 * and in which language, and whether the next episode starts by itself. It is kept in this browser only; a browser
 * that refuses storage (private mode, a blocked site) simply forgets it.
 */
export interface PlayerPreferences {
  volume: number;
  muted: boolean;
  /** The language of the subtitles the viewer chose; `null` when they turned subtitles off; `undefined` when they never chose. */
  captions?: string | null;
  /** `undefined` until the viewer decides, so that the setting of the platform applies. */
  autoplayNext?: boolean;
}

const STORAGE_KEY = 'fadaa.player';
const DEFAULTS: PlayerPreferences = { volume: 1, muted: false };

export function readPlayerPreferences(): PlayerPreferences {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<PlayerPreferences> | null;

    if (!stored || typeof stored !== 'object') {
      return DEFAULTS;
    }

    return {
      volume: typeof stored.volume === 'number' && stored.volume >= 0 && stored.volume <= 1 ? stored.volume : DEFAULTS.volume,
      muted: stored.muted === true,
      captions: typeof stored.captions === 'string' || stored.captions === null ? stored.captions : undefined,
      autoplayNext: typeof stored.autoplayNext === 'boolean' ? stored.autoplayNext : undefined,
    };
  } catch {
    return DEFAULTS;
  }
}

export function savePlayerPreferences(change: Partial<PlayerPreferences>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readPlayerPreferences(), ...change }));
  } catch {
    // Nothing to do: the choice holds for this visit.
  }
}
