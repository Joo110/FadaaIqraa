import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  ChatModerationEntry,
  ChatRestriction,
  LiveChatState,
  LiveComment,
  LiveCommentPage,
  ModerationLogQuery,
  PostCommentRequest,
  RestrictUserRequest,
} from './chat.types';

function base(broadcastId: string): string {
  return `/live-broadcasts/${broadcastId}/chat`;
}

export const chatService = {
  state(broadcastId: string, signal?: AbortSignal): Promise<LiveChatState> {
    return http.get<LiveChatState>(base(broadcastId), { signal });
  },
  /** The newest comments, or the ones before the given comment. */
  comments(broadcastId: string, before?: string, signal?: AbortSignal): Promise<LiveCommentPage> {
    return http.get<LiveCommentPage>(`${base(broadcastId)}/comments`, { params: { before }, signal });
  },
  post(broadcastId: string, request: PostCommentRequest): Promise<LiveComment> {
    return http.post<LiveComment>(`${base(broadcastId)}/comments`, request);
  },
  remove(broadcastId: string, commentId: string): Promise<void> {
    return http.delete(`${base(broadcastId)}/comments/${commentId}`);
  },
  pin(broadcastId: string, commentId: string): Promise<LiveComment> {
    return http.put<LiveComment>(`${base(broadcastId)}/comments/${commentId}/pin`);
  },
  unpin(broadcastId: string, commentId: string): Promise<void> {
    return http.delete(`${base(broadcastId)}/comments/${commentId}/pin`);
  },
  restrictions(broadcastId: string, signal?: AbortSignal): Promise<ChatRestriction[]> {
    return http.get<ChatRestriction[]>(`${base(broadcastId)}/restrictions`, { signal });
  },
  restrict(broadcastId: string, request: RestrictUserRequest): Promise<ChatRestriction> {
    return http.post<ChatRestriction>(`${base(broadcastId)}/restrictions`, request);
  },
  lift(broadcastId: string, restrictionId: string): Promise<void> {
    return http.delete(`${base(broadcastId)}/restrictions/${restrictionId}`);
  },
  setEnabled(broadcastId: string, enabled: boolean): Promise<LiveChatState> {
    return http.put<LiveChatState>(`${base(broadcastId)}/enabled`, { enabled });
  },
  moderationLog(broadcastId: string, query: ModerationLogQuery, signal?: AbortSignal): Promise<PagedResult<ChatModerationEntry>> {
    return http.get<PagedResult<ChatModerationEntry>>(`${base(broadcastId)}/moderation-log`, { params: query, signal });
  },
};
