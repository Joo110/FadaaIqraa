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
  /** Where a video stands on its way to being streamed. Pictures and sound recordings stay at `None`. */
  processingStatus: MediaProcessingStatus;
  /** How far the conversion is, from 0 to 100. */
  processingProgress: number;
  /** Why the conversion failed, in the words of the server. */
  processingError: string | null;
  /** The playlist of the converted video: several sizes the player switches between. */
  streamUrl: string | null;
  posterUrl: string | null;
  /** The heights the video was converted to, smallest first. */
  renditions: number[];
  /** Frames taken from the video, to choose its poster from. */
  stillUrls: string[];
}

/**
 * `None`: stored as it is (a picture, a sound recording, or a video on a server that does not convert).
 * `Processing`: waiting for its conversion or in the middle of it. `Ready`: converted and playable.
 * `Failed`: the conversion gave up; `processingError` says why.
 */
export type MediaProcessingStatus = 'None' | 'Processing' | 'Ready' | 'Failed';

export type TextTrackKind = 'Subtitles' | 'Captions';

export const TEXT_TRACK_KINDS: readonly TextTrackKind[] = ['Subtitles', 'Captions'];

/** A subtitle file of a video, stored as WebVTT. */
export interface MediaTextTrack {
  id: string;
  languageCode: string;
  label: string;
  kind: TextTrackKind;
  url: string;
  sizeBytes: number;
  isDefault: boolean;
}

export interface AddTextTrackInput {
  file: File;
  languageCode: string;
  label?: string | null;
  kind: TextTrackKind;
  isDefault: boolean;
}

export interface MediaProcessingItem {
  id: string;
  fileName: string;
  status: MediaProcessingStatus;
  progress: number;
  error: string | null;
  sizeBytes: number;
  createdAt: string;
}

/** The videos that are being converted and the ones whose conversion failed. */
export interface MediaProcessingOverview {
  enabled: boolean;
  processing: number;
  failed: number;
  items: MediaProcessingItem[];
}

export type UploadSessionStatus = 'Open' | 'Completed' | 'Cancelled' | 'Expired' | 'Assembling';

/** A large file on its way to the server in parts. */
export interface UploadSession {
  id: string;
  fileName: string;
  type: MediaFileType;
  totalBytes: number;
  chunkBytes: number;
  partCount: number;
  /** The numbers of the parts the server already holds, so an interrupted upload sends only the rest. */
  receivedParts: number[];
  receivedBytes: number;
  status: UploadSessionStatus;
  fingerprint: string | null;
  description: string | null;
  /** The file of the library the upload became, once it is finished. */
  assetId: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface StartUploadRequest {
  fileName: string;
  type: MediaFileType;
  totalBytes: number;
  description?: string | null;
  /** Names the same file again after a reload, so its upload continues instead of starting over. */
  fingerprint?: string | null;
}

export interface UploadPartResult {
  number: number;
  sizeBytes: number;
  hash: string;
}

/** A place that shows an image: which record, and in which of its fields. */
export interface MediaUsage {
  entityType: 'Station' | 'StationCategory' | 'Academy' | 'ContentItem' | 'Course' | 'User' | 'HeroBanner' | 'PlatformSetting' | 'Podcast' | 'PodcastEpisode' | 'LiveBroadcast' | 'Series';
  entityId: string | null;
  name: string;
  field: string;
}

export interface MediaAssetDetails extends MediaAsset {
  uploadedByName: string | null;
  usages: MediaUsage[];
  textTracks: MediaTextTrack[];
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
  /** The largest file that may be sent in parts. */
  maxChunkedUploadBytes: number;
  chunkBytes: number;
  /** Whether the server converts videos for streaming. */
  videoProcessing: boolean;
  maxVideoHeight: number;
  maxTextTrackBytes: number;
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
