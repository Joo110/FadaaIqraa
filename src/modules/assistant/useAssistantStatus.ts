import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/modules/authentication';
import { http } from '@/shared/api';

import type { AssistantStatus } from './assistant.types';

export const assistantKeys = {
  status: ['assistant', 'status'] as const,
  conversations: ['me', 'assistant', 'conversations'] as const,
};

const ONE_MINUTE = 60_000;

/**
 * Whether the assistant answers at all. Asked on every page, so it is a small request that is kept for a while, and
 * it lives apart from the conversation itself, which is only fetched when somebody opens the assistant.
 */
export function useAssistantStatus() {
  const { status, user } = useSession();

  return useQuery({
    // What a visitor may ask differs from what a member may, so each has an answer of their own.
    queryKey: [...assistantKeys.status, user?.id ?? 'visitor'] as const,
    queryFn: ({ signal }) => http.get<AssistantStatus>('/assistant/status', { signal }),
    enabled: status !== 'loading',
    staleTime: ONE_MINUTE,
    retry: false,
  });
}
