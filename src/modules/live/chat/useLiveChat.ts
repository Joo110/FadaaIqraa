import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { useSession } from '@/modules/authentication';

import type { ChatConnectionStatus, LiveChatEvent, LiveChatState, LiveComment } from './chat.types';
import { openChatConnection } from './chatConnection';
import { chatService } from './chatService';
import { chatReducer, EMPTY_COMMENTS } from './chatStore';
import type { ChatComments } from './chatStore';

export const chatKeys = {
  state: (broadcastId: string) => ['live', 'chat', broadcastId, 'state'] as const,
  restrictions: (broadcastId: string) => ['live', 'chat', broadcastId, 'restrictions'] as const,
  log: (broadcastId: string, page: number) => ['live', 'chat', broadcastId, 'log', page] as const,
};

/** How often the panel asks the API itself while the push channel is not there. */
const FALLBACK_POLL_MS = 6000;
const STATE_REFRESH_MS = 60_000;
/** How soon the state is read again while the page says "on air" and the API has not caught up yet. */
const STATE_CATCH_UP_MS = 3000;
/**
 * How long after joining the newest comments are read once more. A server keeps its newest page for a second and
 * its state for two, so only a reading after that is sure to hold everything written before the join.
 */
const SETTLE_AFTER_JOIN_MS = 2200;

export interface LiveChat {
  state: LiveChatState | undefined;
  stateFailed: boolean;
  comments: ChatComments;
  status: ChatConnectionStatus;
  participants: number;
  pinned: LiveComment | null;
  loadingOlder: boolean;
  loadOlder: () => void;
  /** Puts a comment the member just sent on screen without waiting for the push channel. */
  addOwn: (comment: LiveComment) => void;
  removeLocally: (commentId: string) => void;
  refresh: () => void;
}

/**
 * Everything the chat panel of one broadcast shows, kept current: the comments arrive over the push channel, and
 * whatever was missed while the line was down is read again from the API.
 *
 * The push channel is open only while the broadcast is on air (`live`). Before and after, nothing can be written,
 * so the panel shows what is there and holds no connection: the page of a recording that many people watch later
 * costs the servers nothing.
 */
export function useLiveChat(broadcastId: string, live: boolean): LiveChat {
  const queryClient = useQueryClient();
  const { status: sessionStatus, user } = useSession();
  const [comments, dispatch] = useReducer(chatReducer, EMPTY_COMMENTS);
  const [status, setStatus] = useState<ChatConnectionStatus>(live ? 'connecting' : 'idle');
  const [participants, setParticipants] = useState<number | null>(null);
  const [pinned, setPinned] = useState<LiveComment | null | undefined>(undefined);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const oldest = useRef<string | null>(null);
  const userId = user?.id ?? null;

  oldest.current = comments.items[0]?.id ?? null;

  const state = useQuery({
    queryKey: chatKeys.state(broadcastId),
    queryFn: ({ signal }) => chatService.state(broadcastId, signal),
    // What a member may do depends on who they are, so the answer is read again when the session changes.
    enabled: sessionStatus !== 'loading',
    refetchInterval: (query) => {
      if (!live) {
        return false;
      }

      const current = query.state.data;

      return current && current.enabled && !current.isOpen ? STATE_CATCH_UP_MS : STATE_REFRESH_MS;
    },
    staleTime: 5000,
  });

  const refreshState = useCallback(() => void queryClient.invalidateQueries({ queryKey: chatKeys.state(broadcastId) }), [queryClient, broadcastId]);

  const loadLatest = useCallback(
    (signal?: AbortSignal) =>
      chatService
        .comments(broadcastId, undefined, signal)
        .then((page) => dispatch({ kind: 'latest', page }))
        .catch(() => undefined),
    [broadcastId],
  );

  useEffect(() => {
    if (sessionStatus !== 'loading') {
      refreshState();
    }
  }, [sessionStatus, userId, refreshState]);

  // What was written so far: read once for every broadcast, on air or not.
  useEffect(() => {
    const controller = new AbortController();

    dispatch({ kind: 'reset' });
    setPinned(undefined);
    setParticipants(null);
    void loadLatest(controller.signal);

    return () => controller.abort();
  }, [broadcastId, loadLatest]);

  // The push channel, for as long as the broadcast is on air.
  useEffect(() => {
    // Going on air and going off air both change what a visitor may do.
    refreshState();

    if (!live) {
      setStatus('idle');
      setParticipants(null);

      return undefined;
    }

    setStatus('connecting');

    let settle: number | undefined;

    const applyEvents = (events: LiveChatEvent[]) => {
      dispatch({ kind: 'events', events });

      for (const event of events) {
        if (event.type === 'CommentPinned') {
          setPinned(event.comment);
        } else if (event.type === 'CommentUnpinned') {
          setPinned(null);
        } else if (event.type === 'CommentDeleted') {
          setPinned((current) => (current && current.id === event.commentId ? null : current));
        } else if (event.type === 'UserCommentsRemoved') {
          setPinned((current) => (current && current.author.id === event.userId ? null : current));
        }

        if (event.type === 'ChatEnabled' || event.type === 'ChatDisabled' || event.type === 'UserCommentsRemoved') {
          refreshState();
        }
      }
    };

    const connection = openChatConnection(broadcastId, {
      onEvents: (batch) => {
        if (batch.broadcastId === broadcastId) {
          applyEvents(batch.events);
        }
      },
      onAudience: (notice) => {
        if (notice.broadcastId === broadcastId) {
          setParticipants(notice.participants);
        }
      },
      onStatus: setStatus,
      onJoined: (rejoined) => {
        // The channel only carries what happens from the join on. Whatever was written, deleted or pinned between
        // the reading of the comments and the join, or while the line was down, is not in it: so the comments and
        // the state are read again now, and once more when the servers' short-lived copies have expired.
        if (rejoined) {
          setPinned(undefined);
        }

        refreshState();
        void loadLatest();
        window.clearTimeout(settle);
        settle = window.setTimeout(() => {
          refreshState();
          void loadLatest();
        }, SETTLE_AFTER_JOIN_MS);
      },
    });

    return () => {
      window.clearTimeout(settle);
      connection.stop();
    };
  }, [broadcastId, live, loadLatest, refreshState]);

  // Without the push channel the panel still follows the conversation, a few seconds behind.
  useEffect(() => {
    if (status !== 'offline' && status !== 'reconnecting') {
      return undefined;
    }

    const timer = window.setInterval(() => {
      void loadLatest();
      setPinned(undefined);
      refreshState();
    }, FALLBACK_POLL_MS);

    return () => window.clearInterval(timer);
  }, [status, loadLatest, refreshState]);

  const loadOlder = useCallback(() => {
    const before = oldest.current;

    if (!before || loadingOlder) {
      return;
    }

    setLoadingOlder(true);
    chatService
      .comments(broadcastId, before)
      .then((page) => dispatch({ kind: 'older', page }))
      .catch(() => undefined)
      .finally(() => setLoadingOlder(false));
  }, [broadcastId, loadingOlder]);

  const addOwn = useCallback((comment: LiveComment) => dispatch({ kind: 'posted', comment }), []);
  const removeLocally = useCallback((commentId: string) => {
    dispatch({ kind: 'removed', commentId });
    setPinned((current) => (current && current.id === commentId ? null : current));
  }, []);

  const refresh = useCallback(() => {
    setPinned(undefined);
    refreshState();
    void loadLatest();
  }, [refreshState, loadLatest]);

  return {
    state: state.data,
    stateFailed: state.isError,
    comments,
    status,
    participants: participants ?? state.data?.participants ?? 0,
    // The push channel knows the pinned comment sooner than the next reading of the state does.
    pinned: pinned === undefined ? (state.data?.pinned ?? null) : pinned,
    loadingOlder,
    loadOlder,
    addOwn,
    removeLocally,
    refresh,
  };
}
