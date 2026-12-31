import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { currentLanguageCode } from '@/i18n/config';
import { useSession } from '@/modules/authentication';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';

import type { AssistantConversation, AssistantStatus, AssistantStoredMessage, AssistantStreamEvent, ChatMessage } from './assistant.types';
import { assistantService, streamChat } from './assistantService';

export const assistantKeys = {
  status: ['assistant', 'status'] as const,
  conversations: ['me', 'assistant', 'conversations'] as const,
};

const ONE_MINUTE = 60_000;
let localIds = 0;

function localId(): string {
  localIds += 1;

  return `local-${localIds}`;
}

function fromStored(message: AssistantStoredMessage): ChatMessage {
  return { id: message.id, role: message.role, content: message.content, status: message.status, sources: message.sources, links: message.links, pending: false, error: null };
}

/** Whether the assistant answers at all. Asked on every page, so it is a small request that is kept for a while. */
export function useAssistantStatus() {
  const { status, user } = useSession();

  return useQuery({
    // What a visitor may ask differs from what a member may, so each has an answer of their own.
    queryKey: [...assistantKeys.status, user?.id ?? 'visitor'] as const,
    queryFn: ({ signal }) => assistantService.status(signal),
    enabled: status !== 'loading',
    staleTime: ONE_MINUTE,
    retry: false,
  });
}

export interface Assistant {
  status: AssistantStatus | undefined;
  messages: ChatMessage[];
  conversationId: string | null;
  title: string | null;
  /** True while an answer is being written. */
  busy: boolean;
  loadingConversation: boolean;
  conversations: AssistantConversation[];
  conversationsLoading: boolean;
  send: (text: string) => void;
  stop: () => void;
  startNew: () => void;
  open: (id: string) => void;
  rename: (id: string, title: string) => void;
  remove: (id: string) => void;
  removeAll: () => void;
}

/**
 * One conversation with the assistant: what was asked and answered, the answer that is arriving, and for a member
 * the conversations kept on the server. A visitor's questions are kept in this page only and each stands alone.
 *
 * Nothing here knows how a question was entered or how an answer is presented, so a spoken question and a spoken
 * answer can be added later around the same `send` and the same stream of text.
 */
export function useAssistant(): Assistant {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const describe = useErrorMessage();
  const { status: sessionStatus, user } = useSession();
  const statusQuery = useAssistantStatus();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const running = useRef<AbortController | null>(null);
  const loading = useRef<AbortController | null>(null);
  const signedIn = sessionStatus === 'authenticated';
  const userId = user?.id ?? null;

  const conversations = useQuery({
    queryKey: assistantKeys.conversations,
    queryFn: ({ signal }) => assistantService.conversations(signal),
    enabled: signedIn && statusQuery.data?.enabled === true,
    staleTime: ONE_MINUTE,
  });

  const reset = useCallback(() => {
    running.current?.abort();
    loading.current?.abort();
    setMessages([]);
    setConversationId(null);
    setTitle(null);
    setBusy(false);
    setLoadingConversation(false);
  }, []);

  // Another person signed in, or the member signed out: what is on screen belonged to someone else.
  useEffect(() => reset, [userId, reset]);

  const setRemaining = useCallback(
    (remaining: number) => {
      queryClient.setQueryData<AssistantStatus>([...assistantKeys.status, userId ?? 'visitor'], (current) => (current ? { ...current, remaining } : current));
    },
    [queryClient, userId],
  );

  const send = useCallback(
    (text: string) => {
      const question = text.trim();

      if (!question || running.current) {
        return;
      }

      const answerId = localId();
      const controller = new AbortController();
      const patch = (change: (message: ChatMessage) => ChatMessage) => setMessages((current) => current.map((message) => (message.id === answerId ? change(message) : message)));
      let finished = false;

      running.current = controller;
      setBusy(true);
      setMessages((current) => [
        ...current,
        { id: localId(), role: 'User', content: question, status: null, sources: [], links: [], pending: false, error: null },
        { id: answerId, role: 'Assistant', content: '', status: null, sources: [], links: [], pending: true, error: null },
      ]);

      const onEvent = (event: AssistantStreamEvent) => {
        switch (event.name) {
          case 'started':
            setRemaining(event.data.remaining);

            if (event.data.conversationId) {
              setConversationId(event.data.conversationId);
              setTitle((current) => event.data.title ?? current);
              void queryClient.invalidateQueries({ queryKey: assistantKeys.conversations });
            }

            break;
          case 'context':
            patch((message) => ({ ...message, sources: event.data.sources, links: event.data.links }));
            break;
          case 'delta':
            patch((message) => ({ ...message, content: message.content + event.data.text }));
            break;
          case 'done':
            finished = true;
            patch((message) => ({ ...message, status: event.data.status, sources: event.data.sources, links: event.data.links, pending: false }));
            break;
          case 'error':
            finished = true;
            patch((message) => ({ ...message, status: 'Failed', pending: false, error: t('assistant.failed') }));
            break;
          default:
            break;
        }
      };

      streamChat({ conversationId, message: question, languageCode: currentLanguageCode() }, onEvent, controller.signal)
        .then(() => {
          if (!finished) {
            // The line closed before the answer was complete.
            patch((message) => ({ ...message, status: 'Interrupted', pending: false }));
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) {
            patch((message) => ({ ...message, status: 'Interrupted', pending: false }));

            return;
          }

          patch((message) => ({ ...message, status: 'Failed', pending: false, error: describe(error).message }));
          void queryClient.invalidateQueries({ queryKey: assistantKeys.status });
        })
        .finally(() => {
          if (running.current === controller) {
            running.current = null;
            setBusy(false);
          }
        });
    },
    [conversationId, describe, queryClient, setRemaining, t],
  );

  const stop = useCallback(() => running.current?.abort(), []);

  const open = useCallback(
    (id: string) => {
      reset();

      const controller = new AbortController();

      loading.current = controller;
      setConversationId(id);
      setLoadingConversation(true);
      assistantService
        .conversation(id, controller.signal)
        .then((conversation) => {
          setTitle(conversation.title);
          setMessages(conversation.messages.map(fromStored));
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setConversationId(null);
            void queryClient.invalidateQueries({ queryKey: assistantKeys.conversations });
          }
        })
        .finally(() => {
          if (loading.current === controller) {
            loading.current = null;
            setLoadingConversation(false);
          }
        });
    },
    [queryClient, reset],
  );

  const renameMutation = useApiMutation<AssistantConversation, { id: string; title: string }>({
    mutationFn: ({ id, title: next }) => assistantService.rename(id, next),
    invalidate: [assistantKeys.conversations],
    onSuccess: (conversation) => {
      if (conversation.id === conversationId) {
        setTitle(conversation.title);
      }
    },
  });

  const removeMutation = useApiMutation<void, string>({
    mutationFn: (id) => assistantService.remove(id),
    invalidate: [assistantKeys.conversations],
    successMessage: t('assistant.deleted'),
    onSuccess: (_data, id) => {
      if (id === conversationId) {
        reset();
      }
    },
  });

  const removeAllMutation = useApiMutation<void, void>({
    mutationFn: () => assistantService.removeAll(),
    invalidate: [assistantKeys.conversations],
    successMessage: t('assistant.deletedAll'),
    onSuccess: reset,
  });

  return {
    status: statusQuery.data,
    messages,
    conversationId,
    title,
    busy,
    loadingConversation,
    conversations: conversations.data ?? [],
    conversationsLoading: conversations.isLoading,
    send,
    stop,
    startNew: reset,
    open,
    rename: (id, next) => renameMutation.mutate({ id, title: next }),
    remove: (id) => removeMutation.mutate(id),
    removeAll: () => removeAllMutation.mutate(),
  };
}
