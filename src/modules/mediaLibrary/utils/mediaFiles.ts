import type { MediaFileType, MediaLimits } from '../types/media.types';

import { FALLBACK_LIMITS } from './imageFiles';

const EXTENSIONS: Readonly<Record<MediaFileType, readonly string[]>> = {
  Audio: ['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.wav', '.flac', '.weba'],
  Video: ['.mp4', '.m4v', '.webm', '.mov', '.ogv'],
};

/**
 * A Matroska file is taken where videos are converted: the stream made from it plays everywhere, while the file
 * itself plays in few browsers.
 */
const CONVERTED_ONLY_EXTENSIONS: readonly string[] = ['.mkv'];

/** What a file input is told to offer for each type. */
export const MEDIA_FILE_ACCEPT: Readonly<Record<MediaFileType, string>> = {
  Audio: ['audio/*', ...EXTENSIONS.Audio].join(','),
  Video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg', 'video/x-matroska', ...EXTENSIONS.Video, ...CONVERTED_ONLY_EXTENSIONS].join(','),
};

export type MediaFileProblem = 'type' | 'size';

/**
 * A first check in the browser, so an obviously wrong file is refused before a long upload starts. Browsers name the
 * same format in different ways, so the extension counts as much as the type; the API reads the content itself.
 */
export function checkMediaFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
  type: MediaFileType,
  limits: MediaLimits = FALLBACK_LIMITS,
  /** The largest size to accept; a file sent in parts may be far larger than one sent in a single request. */
  maxBytes: number = limits.maxFileUploadBytes,
): MediaFileProblem | null {
  const name = file.name.toLowerCase();
  const accepted = type === 'Audio' ? limits.acceptedAudioTypes : limits.acceptedVideoTypes;
  const matroska = type === 'Video' && (CONVERTED_ONLY_EXTENSIONS.some((extension) => name.endsWith(extension)) || file.type === 'video/x-matroska');
  const knownType = accepted.includes(file.type) || file.type.startsWith(type === 'Audio' ? 'audio/' : 'video/');
  const knownExtension = EXTENSIONS[type].some((extension) => name.endsWith(extension));

  if (matroska ? !limits.videoProcessing : !knownType && !knownExtension) {
    return 'type';
  }

  return file.size > maxBytes ? 'size' : null;
}

const DURATION_TIMEOUT_MS = 8000;

/** How long a recording plays, in whole seconds, as the browser reads it from the file; `null` when it cannot tell. */
export function readMediaDuration(file: File, type: MediaFileType): Promise<number | null> {
  return new Promise((resolve) => {
    const element = document.createElement(type === 'Audio' ? 'audio' : 'video');
    const address = URL.createObjectURL(file);
    let settled = false;

    const finish = (seconds: number | null) => {
      if (settled) {
        return;
      }

      settled = true;
      window.clearTimeout(timer);
      element.removeAttribute('src');
      URL.revokeObjectURL(address);
      resolve(seconds);
    };

    const timer = window.setTimeout(() => finish(null), DURATION_TIMEOUT_MS);

    element.preload = 'metadata';
    element.onloadedmetadata = () => finish(Number.isFinite(element.duration) && element.duration > 0 ? Math.round(element.duration) : null);
    element.onerror = () => finish(null);
    element.src = address;
  });
}

/** `1:05:30`, `12:30` or a number of seconds, as someone types the length of a recording. `null` for anything else. */
export function parseDuration(text: string): number | null {
  const value = text.trim();

  if (!/^\d{1,5}(:\d{1,2}){0,2}$/.test(value)) {
    return null;
  }

  const parts = value.split(':').map(Number);

  if (parts.slice(1).some((part) => part > 59)) {
    return null;
  }

  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** The name a stored file has in its address, for a field that only knows the address. */
export function fileNameOf(address: string): string {
  try {
    const path = new URL(address).pathname;

    return decodeURIComponent(path.slice(path.lastIndexOf('/') + 1)) || address;
  } catch {
    return address;
  }
}
