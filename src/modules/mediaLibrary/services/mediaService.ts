import type { AxiosProgressEvent } from 'axios';

import { http, httpClient } from '@/shared/api';
import type { ApiEnvelope, PagedResult } from '@/shared/api';

import type {
  AddTextTrackInput,
  MediaAsset,
  MediaAssetDetails,
  MediaLimits,
  MediaListQuery,
  MediaProcessingOverview,
  MediaTextTrack,
  StartUploadRequest,
  UpdateMediaRequest,
  UploadMediaFileInput,
  UploadMediaInput,
  UploadPartResult,
  UploadSession,
} from '../types/media.types';

/** Uploads can be much slower than ordinary requests, so they are not cut off by the usual time limit. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

function progressReporter(onProgress: ((fraction: number) => void) | undefined) {
  if (!onProgress) {
    return undefined;
  }

  return (event: AxiosProgressEvent) => {
    onProgress(event.total ? Math.min(1, event.loaded / event.total) : 0);
  };
}

async function sendFile(url: string, form: FormData, input: Pick<UploadMediaInput, 'onProgress' | 'signal'>, timeout = UPLOAD_TIMEOUT_MS): Promise<MediaAsset> {
  // The browser sets the multipart boundary itself, so no Content-Type is given here.
  const response = await httpClient.post<ApiEnvelope<MediaAsset>>(url, form, {
    timeout,
    signal: input.signal,
    onUploadProgress: progressReporter(input.onProgress),
  });

  return response.data.data;
}

export const mediaService = {
  list(query: MediaListQuery, signal?: AbortSignal): Promise<PagedResult<MediaAsset>> {
    return http.get<PagedResult<MediaAsset>>('/admin/media', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<MediaAssetDetails> {
    return http.get<MediaAssetDetails>(`/admin/media/${id}`, { signal });
  },
  limits(signal?: AbortSignal): Promise<MediaLimits> {
    return http.get<MediaLimits>('/admin/media/limits', { signal });
  },
  upload(input: UploadMediaInput): Promise<MediaAsset> {
    const form = new FormData();

    form.append('file', input.file, input.fileName);
    form.append('kind', input.kind);

    if (input.altText) {
      form.append('altText', input.altText);
    }

    return sendFile('/admin/media', form, input);
  },
  /** Stores an audio or video file as it is. A long recording takes as long as the connection needs, so nothing cuts it off but `signal`. */
  uploadFile(input: UploadMediaFileInput): Promise<MediaAsset> {
    const form = new FormData();

    form.append('file', input.file, input.file.name);
    form.append('type', input.type);

    if (input.durationSeconds !== null && input.durationSeconds !== undefined) {
      form.append('durationSeconds', String(Math.round(input.durationSeconds)));
    }

    if (input.description) {
      form.append('description', input.description);
    }

    return sendFile('/admin/media/files', form, input, 0);
  },
  replace(id: string, input: Pick<UploadMediaInput, 'file' | 'fileName' | 'onProgress' | 'signal'>): Promise<MediaAsset> {
    const form = new FormData();

    form.append('file', input.file, input.fileName);

    return sendFile(`/admin/media/${id}/replace`, form, input);
  },
  update(id: string, request: UpdateMediaRequest): Promise<MediaAsset> {
    return http.put<MediaAsset>(`/admin/media/${id}`, request);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/media/${id}`);
  },
  processing(signal?: AbortSignal): Promise<MediaProcessingOverview> {
    return http.get<MediaProcessingOverview>('/admin/media/processing', { signal });
  },
  reprocess(id: string): Promise<MediaAsset> {
    return http.post<MediaAsset>(`/admin/media/${id}/reprocess`);
  },
  setPoster(id: string, still: number): Promise<MediaAsset> {
    return http.put<MediaAsset>(`/admin/media/${id}/poster`, { still });
  },
  async addTextTrack(id: string, input: AddTextTrackInput): Promise<MediaTextTrack> {
    const form = new FormData();

    form.append('file', input.file, input.file.name);
    form.append('languageCode', input.languageCode);
    form.append('kind', input.kind);
    form.append('isDefault', String(input.isDefault));

    if (input.label) {
      form.append('label', input.label);
    }

    const response = await httpClient.post<ApiEnvelope<MediaTextTrack>>(`/admin/media/${id}/tracks`, form, { timeout: UPLOAD_TIMEOUT_MS });

    return response.data.data;
  },
  removeTextTrack(id: string, trackId: string): Promise<void> {
    return http.delete(`/admin/media/${id}/tracks/${trackId}`);
  },
};

export interface SendPartOptions {
  signal?: AbortSignal;
  /** The SHA-256 of the part in hexadecimal. The server refuses a part that does not match it. */
  hash?: string | null;
  onProgress?: (loadedBytes: number) => void;
}

/** A large audio or video file sent in parts, so a dropped connection costs one part and not the whole file. */
export const uploadsService = {
  start(request: StartUploadRequest, signal?: AbortSignal): Promise<UploadSession> {
    return http.post<UploadSession>('/admin/uploads', request, { signal });
  },
  open(signal?: AbortSignal): Promise<UploadSession[]> {
    return http.get<UploadSession[]>('/admin/uploads', { signal });
  },
  get(id: string, signal?: AbortSignal): Promise<UploadSession> {
    return http.get<UploadSession>(`/admin/uploads/${id}`, { signal });
  },
  async sendPart(id: string, number: number, part: Blob, options: SendPartOptions = {}): Promise<UploadPartResult> {
    const response = await httpClient.put<ApiEnvelope<UploadPartResult>>(`/admin/uploads/${id}/parts/${number}`, part, {
      // A part takes as long as the connection needs; only `signal` stops it.
      timeout: 0,
      signal: options.signal,
      headers: { 'Content-Type': 'application/octet-stream', ...(options.hash ? { 'X-Part-Sha256': options.hash } : {}) },
      onUploadProgress: options.onProgress ? (event) => options.onProgress?.(event.loaded) : undefined,
    });

    return response.data.data;
  },
  complete(id: string, signal?: AbortSignal): Promise<UploadSession> {
    return http.post<UploadSession>(`/admin/uploads/${id}/complete`, undefined, { signal });
  },
  cancel(id: string): Promise<void> {
    return http.delete(`/admin/uploads/${id}`);
  },
};
