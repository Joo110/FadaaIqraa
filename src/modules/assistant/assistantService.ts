import { currentLanguageCode } from '@/i18n/config';
import { refreshSession } from '@/modules/authentication';
import { ApiError, apiConfig, http, httpClient, tokenStore } from '@/shared/api';
import type { ApiEnvelope, ApiErrorBody, PagedResult } from '@/shared/api';

import type {
  AssistantAdminStatus,
  AssistantChatRequest,
  AssistantConversation,
  AssistantConversationDetails,
  AssistantProviderTest,
  AssistantSettings,
  AssistantStatus,
  AssistantStreamEvent,
  AssistantUsageDay,
  KnowledgeLimits,
  KnowledgeListQuery,
  KnowledgeSource,
  KnowledgeSourceDetails,
  SaveKnowledgeSource,
} from './assistant.types';

const STREAM_EVENTS: readonly string[] = ['started', 'context', 'delta', 'done', 'error'];
/** A document can take a while on a slow line. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

function ask(request: AssistantChatRequest, signal: AbortSignal): Promise<Response> {
  const token = tokenStore.getAccessToken();

  return fetch(`${apiConfig.baseUrl}/assistant/chat`, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      'Accept-Language': currentLanguageCode(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(request),
  });
}

async function toError(response: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> | null = null;

  try {
    body = (await response.json()) as Partial<ApiErrorBody>;
  } catch {
    body = null;
  }

  return new ApiError({
    status: response.status,
    code: typeof body?.code === 'string' ? body.code : response.status === 429 ? 'too_many_requests' : response.status === 401 ? 'unauthorized' : 'server_error',
    serverMessage: typeof body?.message === 'string' ? body.message : null,
    traceId: body?.traceId ?? null,
  });
}

/** Turns one block of the stream (`event: name` and `data: json`) into an event, or `null` for anything else. */
export function parseStreamBlock(block: string): AssistantStreamEvent | null {
  let name = '';
  const data: string[] = [];

  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) {
      name = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      data.push(line.slice(5).replace(/^ /, ''));
    }
  }

  if (!STREAM_EVENTS.includes(name) || data.length === 0) {
    return null;
  }

  try {
    return { name, data: JSON.parse(data.join('\n')) } as AssistantStreamEvent;
  } catch {
    return null;
  }
}

/**
 * Sends a question and hands over the answer piece by piece as it is written. The promise settles when the
 * stream ends; it rejects with an `ApiError` when the question is refused before an answer starts (the assistant
 * is off, the daily number of questions is used up), and with the abort error when the visitor stops it.
 */
export async function streamChat(request: AssistantChatRequest, onEvent: (event: AssistantStreamEvent) => void, signal: AbortSignal): Promise<void> {
  let response = await ask(request, signal);

  // An access token that ran out while the page was open is renewed once, as for every other request.
  if (response.status === 401 && tokenStore.getRefreshToken() && (await refreshSession())) {
    response = await ask(request, signal);
  }

  if (!response.ok) {
    throw await toError(response);
  }

  if (!response.body) {
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const drain = (final: boolean) => {
    const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');

    buffer = final ? '' : (blocks.pop() ?? '');

    for (const block of blocks) {
      const event = parseStreamBlock(block);

      if (event) {
        onEvent(event);
      }
    }
  };

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      buffer += decoder.decode();
      drain(true);

      return;
    }

    buffer += decoder.decode(value, { stream: true });
    drain(false);
  }
}

export const assistantService = {
  status(signal?: AbortSignal): Promise<AssistantStatus> {
    return http.get<AssistantStatus>('/assistant/status', { signal });
  },
  conversations(signal?: AbortSignal): Promise<AssistantConversation[]> {
    return http.get<AssistantConversation[]>('/assistant/conversations', { signal });
  },
  conversation(id: string, signal?: AbortSignal): Promise<AssistantConversationDetails> {
    return http.get<AssistantConversationDetails>(`/assistant/conversations/${id}`, { signal });
  },
  rename(id: string, title: string): Promise<AssistantConversation> {
    return http.put<AssistantConversation>(`/assistant/conversations/${id}`, { title });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/assistant/conversations/${id}`);
  },
  removeAll(): Promise<void> {
    return http.delete('/assistant/conversations');
  },
};

function sourceForm(source: SaveKnowledgeSource): FormData {
  const form = new FormData();

  form.append('title', source.title);
  form.append('languageCode', source.languageCode);
  form.append('isEnabled', source.isEnabled ? 'true' : 'false');

  for (const [key, value] of [
    ['author', source.author],
    ['description', source.description],
    ['referenceUrl', source.referenceUrl],
    ['text', source.text],
  ] as const) {
    if (value) {
      form.append(key, value);
    }
  }

  if (source.file) {
    form.append('file', source.file, source.file.name);
  }

  return form;
}

export const assistantAdminService = {
  status(signal?: AbortSignal): Promise<AssistantAdminStatus> {
    return http.get<AssistantAdminStatus>('/admin/assistant/status', { signal });
  },
  saveSettings(settings: AssistantSettings): Promise<AssistantAdminStatus> {
    return http.put<AssistantAdminStatus>('/admin/assistant/settings', settings);
  },
  testProvider(): Promise<AssistantProviderTest> {
    return http.post<AssistantProviderTest>('/admin/assistant/provider/test');
  },
  usage(days: number, signal?: AbortSignal): Promise<AssistantUsageDay[]> {
    return http.get<AssistantUsageDay[]>('/admin/assistant/usage', { params: { days }, signal });
  },
  limits(signal?: AbortSignal): Promise<KnowledgeLimits> {
    return http.get<KnowledgeLimits>('/admin/assistant/sources/limits', { signal });
  },
  sources(query: KnowledgeListQuery, signal?: AbortSignal): Promise<PagedResult<KnowledgeSource>> {
    return http.get<PagedResult<KnowledgeSource>>('/admin/assistant/sources', { params: query, signal });
  },
  source(id: string, signal?: AbortSignal): Promise<KnowledgeSourceDetails> {
    return http.get<KnowledgeSourceDetails>(`/admin/assistant/sources/${id}`, { signal });
  },
  // The browser sets the multipart boundary itself, so no Content-Type is given for the two calls below.
  async createSource(source: SaveKnowledgeSource): Promise<KnowledgeSource> {
    const response = await httpClient.post<ApiEnvelope<KnowledgeSource>>('/admin/assistant/sources', sourceForm(source), { timeout: UPLOAD_TIMEOUT_MS });

    return response.data.data;
  },
  async updateSource(id: string, source: SaveKnowledgeSource): Promise<KnowledgeSource> {
    const response = await httpClient.put<ApiEnvelope<KnowledgeSource>>(`/admin/assistant/sources/${id}`, sourceForm(source), { timeout: UPLOAD_TIMEOUT_MS });

    return response.data.data;
  },
  removeSource(id: string): Promise<void> {
    return http.delete(`/admin/assistant/sources/${id}`);
  },
  reindexSource(id: string): Promise<KnowledgeSource> {
    return http.post<KnowledgeSource>(`/admin/assistant/sources/${id}/reindex`);
  },
  reindexAll(): Promise<number> {
    return http.post<number>('/admin/assistant/sources/reindex');
  },
};
