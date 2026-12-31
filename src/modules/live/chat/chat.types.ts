import type { PagedQuery } from '@/shared/api';

export interface LiveCommentAuthor {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/** The comment another one answers: enough of it to be recognised. */
export interface LiveCommentReply {
  id: string;
  authorName: string;
  excerpt: string;
  isDeleted: boolean;
}

export interface LiveComment {
  id: string;
  broadcastId: string;
  body: string;
  createdAt: string;
  isPinned: boolean;
  author: LiveCommentAuthor;
  replyTo: LiveCommentReply | null;
}

/** A page of comments, oldest first. `hasMore` says whether older ones exist. */
export interface LiveCommentPage {
  items: LiveComment[];
  hasMore: boolean;
}

export type ChatRestrictionKind = 'Muted' | 'Banned';

export interface ChatRestrictionNotice {
  kind: ChatRestrictionKind;
  expiresAt: string | null;
  reason: string | null;
}

export interface LiveChatState {
  broadcastId: string;
  /** Whether the moderators left comments switched on for this broadcast. */
  enabled: boolean;
  /** Whether a comment can be sent right now: switched on, and the broadcast is not over. */
  isOpen: boolean;
  canComment: boolean;
  canModerate: boolean;
  participants: number;
  maxLength: number;
  allowLinks: boolean;
  pinned: LiveComment | null;
  restriction: ChatRestrictionNotice | null;
}

export type LiveChatEventType = 'CommentPosted' | 'CommentDeleted' | 'CommentPinned' | 'CommentUnpinned' | 'ChatEnabled' | 'ChatDisabled' | 'UserCommentsRemoved';

export interface LiveChatEvent {
  type: LiveChatEventType;
  comment: LiveComment | null;
  commentId: string | null;
  userId: string | null;
}

export interface LiveChatBatch {
  broadcastId: string;
  events: LiveChatEvent[];
}

export interface LiveChatAudienceNotice {
  broadcastId: string;
  participants: number;
}

export interface PostCommentRequest {
  body: string;
  replyToId: string | null;
}

export interface RestrictUserRequest {
  userId: string;
  kind: ChatRestrictionKind;
  minutes: number | null;
  reason: string | null;
  removeComments: boolean;
}

export interface ChatRestriction {
  id: string;
  userId: string;
  userName: string;
  broadcastId: string | null;
  kind: ChatRestrictionKind;
  reason: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export type ChatModerationAction =
  | 'CommentDeleted'
  | 'CommentPinned'
  | 'CommentUnpinned'
  | 'UserMuted'
  | 'UserBanned'
  | 'RestrictionLifted'
  | 'ChatEnabled'
  | 'ChatDisabled';

export interface ChatModerationEntry {
  id: string;
  broadcastId: string | null;
  action: ChatModerationAction;
  moderatorId: string;
  moderatorName: string;
  targetUserId: string | null;
  targetUserName: string | null;
  commentId: string | null;
  detail: string | null;
  createdAt: string;
}

export type ModerationLogQuery = PagedQuery;

/** `idle`: no push channel is wanted, because the broadcast is not on air. */
export type ChatConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';

/** Where a broadcast stands, as far as its conversation is concerned: comments can only be written while it is on air. */
export type ChatPhase = 'upcoming' | 'live' | 'ended';
