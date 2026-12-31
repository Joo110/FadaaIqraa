import type { LiveChatEvent, LiveComment, LiveCommentPage } from './chat.types';

/** How many comments a page keeps on screen. Older ones leave the page and can be loaded again. */
export const MAX_COMMENTS_IN_VIEW = 400;

export interface ChatComments {
  items: LiveComment[];
  /** Whether comments older than the first one exist on the server. */
  hasMore: boolean;
  loaded: boolean;
}

export const EMPTY_COMMENTS: ChatComments = { items: [], hasMore: false, loaded: false };

export type ChatAction =
  | { kind: 'latest'; page: LiveCommentPage }
  | { kind: 'older'; page: LiveCommentPage }
  | { kind: 'events'; events: LiveChatEvent[] }
  | { kind: 'posted'; comment: LiveComment }
  | { kind: 'removed'; commentId: string }
  | { kind: 'reset' };

function byTime(first: LiveComment, second: LiveComment): number {
  return first.createdAt < second.createdAt ? -1 : first.createdAt > second.createdAt ? 1 : first.id < second.id ? -1 : first.id > second.id ? 1 : 0;
}

/** Joins two lists into one, each comment once, oldest first. The copy that arrived later wins. */
function merge(current: LiveComment[], incoming: LiveComment[]): LiveComment[] {
  if (incoming.length === 0) {
    return current;
  }

  const byId = new Map(current.map((comment) => [comment.id, comment]));

  for (const comment of incoming) {
    byId.set(comment.id, comment);
  }

  return [...byId.values()].sort(byTime);
}

function trim(state: ChatComments): ChatComments {
  if (state.items.length <= MAX_COMMENTS_IN_VIEW) {
    return state;
  }

  return { ...state, items: state.items.slice(state.items.length - MAX_COMMENTS_IN_VIEW), hasMore: true };
}

function withoutComment(items: LiveComment[], commentId: string): LiveComment[] {
  return items
    .filter((comment) => comment.id !== commentId)
    .map((comment) => (comment.replyTo?.id === commentId ? { ...comment, replyTo: { ...comment.replyTo, excerpt: '', isDeleted: true } } : comment));
}

function applyEvent(items: LiveComment[], event: LiveChatEvent): LiveComment[] {
  switch (event.type) {
    case 'CommentPosted':
      return event.comment ? merge(items, [event.comment]) : items;
    case 'CommentDeleted':
      return event.commentId ? withoutComment(items, event.commentId) : items;
    case 'CommentPinned':
      return items.map((comment) => ({ ...comment, isPinned: comment.id === event.commentId }));
    case 'CommentUnpinned':
      return items.map((comment) => (comment.isPinned ? { ...comment, isPinned: false } : comment));
    case 'UserCommentsRemoved': {
      const removed = new Set(items.filter((comment) => comment.author.id === event.userId).map((comment) => comment.id));

      return items
        .filter((comment) => !removed.has(comment.id))
        .map((comment) => (comment.replyTo && removed.has(comment.replyTo.id) ? { ...comment, replyTo: { ...comment.replyTo, excerpt: '', isDeleted: true } } : comment));
    }
    default:
      return items;
  }
}

export function chatReducer(state: ChatComments, action: ChatAction): ChatComments {
  switch (action.kind) {
    case 'latest': {
      // A first load takes the page as it is. A later one (after an interruption) is joined with what is on screen:
      // when the page does not reach back to it, the gap is closed by dropping what is older than the page.
      if (!state.loaded) {
        return { items: [...action.page.items].sort(byTime), hasMore: action.page.hasMore, loaded: true };
      }

      const known = new Set(state.items.map((comment) => comment.id));
      const overlaps = action.page.items.length === 0 || action.page.items.some((comment) => known.has(comment.id)) || !action.page.hasMore;

      if (!overlaps) {
        return { items: [...action.page.items].sort(byTime), hasMore: true, loaded: true };
      }

      const fresh = new Set(action.page.items.map((comment) => comment.id));
      const sorted = [...action.page.items].sort(byTime);
      const oldest = sorted[0]?.createdAt;
      const newest = sorted.at(-1)?.createdAt;
      // Whatever the server no longer returns inside the span of its page was deleted while the page was away.
      // A comment newer than the page arrived over the push channel after the page was put together, and stays.
      const kept =
        oldest && newest ? state.items.filter((comment) => comment.createdAt < oldest || comment.createdAt > newest || fresh.has(comment.id)) : state.items;

      return trim({ ...state, items: merge(kept, action.page.items) });
    }
    case 'older':
      return { ...state, items: merge(state.items, action.page.items), hasMore: action.page.hasMore };
    case 'events':
      return trim({ ...state, items: action.events.reduce(applyEvent, state.items) });
    case 'posted':
      return trim({ ...state, items: merge(state.items, [action.comment]) });
    case 'removed':
      return { ...state, items: withoutComment(state.items, action.commentId) };
    case 'reset':
      return EMPTY_COMMENTS;
    default:
      return state;
  }
}
