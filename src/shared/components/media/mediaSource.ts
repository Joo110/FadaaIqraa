export type MediaSource =
  | { kind: 'youtube'; embedUrl: string; originalUrl: string }
  | { kind: 'hls'; url: string }
  | { kind: 'file'; url: string };

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;

function youtubeId(url: URL): string | null {
  if (url.hostname === 'youtu.be') {
    return url.pathname.split('/')[1] ?? null;
  }

  if (!YOUTUBE_HOSTS.has(url.hostname)) {
    return null;
  }

  if (url.pathname === '/watch') {
    return url.searchParams.get('v');
  }

  const [, section, id] = url.pathname.split('/');

  if (section === 'embed' || section === 'live' || section === 'shorts') {
    return id ?? null;
  }

  return null;
}

export function resolveMediaSource(rawUrl: string | null | undefined): MediaSource | null {
  const value = rawUrl?.trim();

  if (!value) {
    return null;
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  const id = youtubeId(url);

  if (id && YOUTUBE_ID.test(id)) {
    return { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, originalUrl: value };
  }

  if (url.pathname.toLowerCase().endsWith('.m3u8')) {
    return { kind: 'hls', url: value };
  }

  return { kind: 'file', url: value };
}
