import { apiConfig } from '@/shared/api';

import type { ChatConnectionStatus, LiveChatAudienceNotice, LiveChatBatch } from './chat.types';

export const CHAT_HUB_PATH = '/hubs/live-chat';

export interface ChatConnectionHandlers {
  onEvents: (batch: LiveChatBatch) => void;
  onAudience: (notice: LiveChatAudienceNotice) => void;
  onStatus: (status: ChatConnectionStatus) => void;
  /** Called every time the room was joined: the first time, and after every interruption. */
  onJoined: (rejoined: boolean) => void;
}

export interface ChatConnection {
  stop: () => void;
}

/** How long to wait before each new attempt after the line dropped; the last value repeats for as long as the page is open. */
const RETRY_DELAYS_MS = [0, 1000, 2000, 5000, 10000, 15000, 30000];
const FIRST_ATTEMPT_RETRY_MS = 10000;

/**
 * Opens the push channel of one broadcast. The channel only delivers: comments are sent through the API, so a
 * visitor needs no account to listen, and nothing private travels here.
 *
 * It uses a WebSocket and nothing else. A WebSocket stays on one server for its whole life, so the site can run on
 * several servers without sticky sessions; where a network does not let WebSockets through, the panel falls back
 * to asking the API every few seconds.
 */
export function openChatConnection(broadcastId: string, handlers: ChatConnectionHandlers): ChatConnection {
  let stopped = false;
  let stopConnection: (() => void) | null = null;
  let retryTimer: number | undefined;

  const start = async () => {
    const { HubConnectionBuilder, HttpTransportType, LogLevel } = await import('@microsoft/signalr');

    if (stopped) {
      return;
    }

    const connection = new HubConnectionBuilder()
      .withUrl(`${apiConfig.origin}${CHAT_HUB_PATH}`, { withCredentials: false, skipNegotiation: true, transport: HttpTransportType.WebSockets })
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (context) => RETRY_DELAYS_MS[Math.min(context.previousRetryCount, RETRY_DELAYS_MS.length - 1)] })
      .configureLogging(LogLevel.None)
      .build();

    stopConnection = () => void connection.stop();

    connection.on('events', (batch: LiveChatBatch) => handlers.onEvents(batch));
    connection.on('audience', (notice: LiveChatAudienceNotice) => handlers.onAudience(notice));
    connection.onreconnecting(() => handlers.onStatus('reconnecting'));
    connection.onreconnected(() => void join(true));
    connection.onclose(() => {
      if (!stopped) {
        handlers.onStatus('offline');
      }
    });

    const join = async (rejoined: boolean) => {
      try {
        // The hub answers with the number of listeners it holds for the broadcast, and 0 when it does not know the broadcast.
        const listeners = await connection.invoke<number>('Join', broadcastId);

        if (!(listeners > 0)) {
          throw new Error('The hub does not know this broadcast.');
        }

        if (!stopped) {
          handlers.onStatus('connected');
          handlers.onJoined(rejoined);
        }
      } catch {
        if (!stopped) {
          handlers.onStatus('offline');
        }
      }
    };

    const connect = async () => {
      if (stopped) {
        return;
      }

      try {
        await connection.start();
        await join(false);
      } catch {
        if (!stopped) {
          // The very first attempt is not covered by the automatic reconnection of the library.
          handlers.onStatus('offline');
          retryTimer = window.setTimeout(() => void connect(), FIRST_ATTEMPT_RETRY_MS);
        }
      }
    };

    await connect();
  };

  handlers.onStatus('connecting');

  start().catch(() => {
    if (!stopped) {
      handlers.onStatus('offline');
    }
  });

  return {
    stop: () => {
      stopped = true;
      window.clearTimeout(retryTimer);
      stopConnection?.();
    },
  };
}
