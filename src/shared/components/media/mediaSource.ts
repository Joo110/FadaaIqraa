export type MediaSource =
  | { kind: 'youtube'; embedUrl: string; originalUrl: string }
  | { kind: 'vimeo'; embedUrl: string; originalUrl: string }
  | { kind: 'hls'; url: string }
  | { kind: 'file'; url: string };

/** A source that is shown in a frame of its provider instead of in the platform's own player. */
export type EmbeddedSource = Extract<MediaSource, { embedUrl: string }>;

// The API recognises exactly the same addresses (ExternalStream.Detect): both sides are checked against one list of
// examples, so an address the dashboard accepts is always one the watch page can show.
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;
const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);
const VIMEO_ID = /^\d{4,12}$/;
const VIMEO_HASH = /^[0-9a-f]{6,16}$/;
/** Numbers that follow these words name a collection or an event, not a video. */
const VIMEO_COLLECTIONS = new Set(['showcase', 'album', 'event']);

function youtubeId(url: URL, segments: string[]): string | null {
  if (url.hostname === 'youtu.be') {
    return segments[0] ?? null;
  }

  if (!YOUTUBE_HOSTS.has(url.hostname)) {
    return null;
  }

  if (url.pathname === '/watch') {
    return url.searchParams.get('v');
  }

  const [section, id] = segments;

  if (section === 'embed' || section === 'live' || section === 'shorts') {
    return id ?? null;
  }

  return null;
}

/** Where the number of the video sits in a Vimeo address, or -1 when the address names none. */
function vimeoVideoIndex(segments: string[]): number {
  const marked = segments.findIndex((segment, index) => (segment === 'video' || segment === 'videos') && VIMEO_ID.test(segments[index + 1] ?? ''));

  if (marked >= 0) {
    return marked + 1;
  }

  return segments.findIndex((segment, index) => VIMEO_ID.test(segment) && !(index > 0 && VIMEO_COLLECTIONS.has(segments[index - 1] ?? '')));
}

/** The address Vimeo offers for showing a video or a live event inside another page, or `null` for any other address. */
function vimeoEmbedUrl(url: URL, segments: string[]): string | null {
  if (!VIMEO_HOSTS.has(url.hostname)) {
    return null;
  }

  const eventIndex = segments.indexOf('event');

  if (eventIndex >= 0) {
    const eventId = segments[eventIndex + 1] ?? '';

    if (!VIMEO_ID.test(eventId)) {
      return null;
    }

    // An unlisted event carries a private part after its number, or after the word "embed" in the address Vimeo
    // hands out for frames. Without it Vimeo shows such an event to nobody.
    const next = segments[eventIndex + 2] ?? '';
    const hash = next === 'embed' ? (segments[eventIndex + 3] ?? '') : next;

    return `https://vimeo.com/event/${eventId}/embed${VIMEO_HASH.test(hash) ? `/${hash}` : ''}`;
  }

  const idIndex = vimeoVideoIndex(segments);

  if (idIndex < 0) {
    return null;
  }

  // An unlisted video carries a second, private part: after its number or as the `h` parameter.
  const hash = url.searchParams.get('h') ?? segments[idIndex + 1] ?? '';

  return `https://player.vimeo.com/video/${segments[idIndex]}${VIMEO_HASH.test(hash) ? `?h=${hash}` : ''}`;
}

export function isEmbeddedSource(source: MediaSource | null): source is EmbeddedSource {
  return source !== null && (source.kind === 'youtube' || source.kind === 'vimeo');
}

export function resolveMediaSource(rawUrl: string | null | undefined): MediaSource | null {
  const value = rawUrl?.trim();

  if (!value) {
    return null;
  }

  let url: URL;

  try {
    // The platform's own addresses (the playlist of a live broadcast, a recording, an uploaded file) are
    // site-relative when the site and the API share one origin, so those are read against the page. External
    // addresses are always absolute: the API refuses any other, so a relative value never names one.
    url = new URL(value, value.startsWith('/') ? globalThis.location?.origin : undefined);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  const segments = url.pathname.split('/').filter(Boolean);
  const id = youtubeId(url, segments);

  if (id && YOUTUBE_ID.test(id)) {
    // `playsinline` keeps the video inside the page on an iPhone instead of taking over the whole screen.
    return { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1`, originalUrl: value };
  }

  const vimeo = vimeoEmbedUrl(url, segments);

  if (vimeo) {
    return { kind: 'vimeo', embedUrl: vimeo, originalUrl: value };
  }

  if (url.pathname.toLowerCase().endsWith('.m3u8')) {
    return { kind: 'hls', url: value };
  }

  return { kind: 'file', url: value };
}
