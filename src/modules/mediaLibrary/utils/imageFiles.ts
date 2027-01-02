import type { ImageLimits, MediaKind, MediaLimits } from '../types/media.types';

export const ACCEPTED_IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = ['.jpg', '.jpeg', '.png', '.webp'];
/** What a file input is told to offer. */
export const IMAGE_INPUT_ACCEPT = [...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',');

/** The limits to check against before the server has answered; the server applies its own either way. */
export const FALLBACK_LIMITS: MediaLimits = {
  maxUploadBytes: 10 * 1024 * 1024,
  maxPixels: 40_000_000,
  acceptedContentTypes: [...ACCEPTED_IMAGE_TYPES],
  maxFileUploadBytes: 500 * 1024 * 1024,
  acceptedAudioTypes: ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/flac', 'audio/webm'],
  acceptedVideoTypes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
  maxChunkedUploadBytes: 10 * 1024 * 1024 * 1024,
  chunkBytes: 8 * 1024 * 1024,
  videoProcessing: true,
  maxVideoHeight: 1080,
  maxTextTrackBytes: 2 * 1024 * 1024,
};

export type ImageFileProblem = 'type' | 'size';

/** A first check in the browser, so an obviously wrong file is refused before it is sent. The API checks the content. */
export function checkImageFile(file: Pick<File, 'name' | 'type' | 'size'>, limits: ImageLimits = FALLBACK_LIMITS): ImageFileProblem | null {
  const name = file.name.toLowerCase();
  const knownType = limits.acceptedContentTypes.includes(file.type);
  const knownExtension = ACCEPTED_IMAGE_EXTENSIONS.some((extension) => name.endsWith(extension));

  // Some phones and file managers give no type at all; the extension then decides.
  if (!(knownType || (file.type === '' && knownExtension))) {
    return 'type';
  }

  return file.size > limits.maxUploadBytes ? 'size' : null;
}

/** 1.5 MB, 320 kB: sizes in the units people see in their file manager, with the digits of the interface language. */
export function formatBytes(bytes: number, locale: string): string {
  const units = ['B', 'kB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  const digits = unit === 0 || value >= 100 ? 0 : 1;

  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
}

/** Width divided by height that suits each kind of image; `null` leaves the shape of the picture alone. */
export const KIND_ASPECT_RATIOS: Readonly<Record<MediaKind, number | null>> = {
  General: null,
  Logo: 1,
  Avatar: 1,
  Cover: 16 / 9,
  Thumbnail: 16 / 9,
  Banner: 21 / 9,
};

export { responsiveSources, thumbnailUrl } from '@/shared/utils/storedImages';
export type { ResponsiveSource } from '@/shared/utils/storedImages';
