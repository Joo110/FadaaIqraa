import { resolveMediaSource } from '@/shared/components/media/mediaSource';

import type { ExternalProvider } from '../types/live.types';

const FILE_EXTENSIONS = ['.mp4', '.webm', '.ogg', '.ogv', '.mov', '.m4v', '.mp3', '.m4a', '.aac', '.wav', '.oga'] as const;

/**
 * What an external address is, as far as the platform can show it: an HLS stream, a YouTube or Vimeo page, or a
 * media file. `null` for anything else, which the API refuses as well.
 */
export function detectProvider(address: string | null | undefined): ExternalProvider | null {
  const source = resolveMediaSource(address);

  if (!source) {
    return null;
  }

  if (source.kind === 'youtube') {
    return 'YouTube';
  }

  if (source.kind === 'vimeo') {
    return 'Vimeo';
  }

  if (source.kind === 'hls') {
    return 'Hls';
  }

  const path = new URL(source.url).pathname.toLowerCase();

  return FILE_EXTENSIONS.some((extension) => path.endsWith(extension)) ? 'File' : null;
}

/** The names of the providers are their own; only a plain media file has a word of the interface. */
export const PROVIDER_NAMES: Readonly<Record<Exclude<ExternalProvider, 'File'>, string>> = { Hls: 'HLS', YouTube: 'YouTube', Vimeo: 'Vimeo' };
