import type { PagedQuery } from '@/shared/api';

export type MediaKind = 'General' | 'Logo' | 'Cover' | 'Banner' | 'Thumbnail' | 'Avatar';

export const MEDIA_KINDS: readonly MediaKind[] = ['General', 'Logo', 'Cover', 'Banner', 'Thumbnail', 'Avatar'];

export function isMediaKind(value: string | null | undefined): value is MediaKind {
  return MEDIA_KINDS.includes(value as MediaKind);
}

/** What a file of the library is. Pictures are processed into several sizes; audio and video files are stored as they are. */
export type MediaType = 'Image' | 'Audio' | 'Video';

export const MEDIA_TYPES: readonly MediaType[] = ['Image', 'Audio', 'Video'];

/** The types that are uploaded as they are, for the episodes of a podcast. */
export type MediaFileType = Exclude<MediaType, 'Image'>;

export function isMediaType(value: string | null | undefined): value is MediaType {
  return MEDIA_TYPES.includes(value as MediaType);
}

export function isMediaFileType(value: string | null | undefined): value is MediaFileType {
  return value === 'Audio' || value === 'Video';
}

/** One of the smaller copies the API stores next to an uploaded image. */
export interface MediaVariant {
  width: number;
  height: number;
  sizeBytes: number;
  url: string;
}

export interface MediaAsset {
  id: string;
  fileName: string;
  altText: string | null;
  kind: MediaKind;
  type: MediaType;
  /** The length of an audio or video file as the browser measured it before the upload, when it could. */
  durationSeconds: number | null;
  /** The address of the stored image at its full size. This is what forms save. */
  url: string;
  contentType: string;
  width: number;
  height: number;
  sizeBytes: number;
  /** The full-size file and every smaller copy together. */
  totalSizeBytes: number;
  variants: MediaVariant[];
  usageCount: number;
  createdAt: string;
  updatedAt: string | null;
}

/** A place that shows an image: which record, and in which of its fields. */
export interface MediaUsage {
  entityType: 'Station' | 'StationCategory' | 'Academy' | 'ContentItem' | 'Course' | 'User' | 'HeroBanner' | 'PlatformSetting' | 'Podcast' | 'PodcastEpisode' | 'LiveBroadcast';
  entityId: string | null;
  name: string;
  field: string;
}

export interface MediaAssetDetails extends MediaAsset {
  uploadedByName: string | null;
  usages: MediaUsage[];
}

export interface MediaListQuery extends PagedQuery {
  search?: string;
  kind?: MediaKind;
  /** Pictures unless another type is asked for. */
  type?: MediaType;
  unused?: boolean;
}

/** What the server accepts as a picture. */
export interface ImageLimits {
  maxUploadBytes: number;
  maxPixels: number;
  acceptedContentTypes: string[];
}

/** The limits of the media library: those of pictures, and those of audio and video files. */
export interface MediaLimits extends ImageLimits {
  /** The largest audio or video file the server takes. */
  maxFileUploadBytes: number;
  acceptedAudioTypes: string[];
  acceptedVideoTypes: string[];
}

export interface UpdateMediaRequest {
  altText: string | null;
  kind: MediaKind;
}

export interface UploadMediaInput {
  file: Blob;
  fileName: string;
  kind: MediaKind;
  altText?: string | null;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export interface UploadMediaFileInput {
  file: File;
  type: MediaFileType;
  durationSeconds?: number | null;
  description?: string | null;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/**
 * Another way to store a picture than the media library: for a picture that belongs to one person, such as their own
 * profile picture, which they may upload without any permission of the dashboard.
 */
export interface ImageUploader {
  /** The limits of this way of uploading, once the server has told them. */
  limits: ImageLimits | undefined;
  /** Stores the picture and resolves with the address it has now. */
  send: (input: Pick<UploadMediaInput, 'file' | 'fileName' | 'onProgress'>) => Promise<string>;
}
