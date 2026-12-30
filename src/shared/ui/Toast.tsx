import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/shared/api';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { cn } from '@/shared/utils/cn';

type ToastTone = 'success' | 'error' | 'info';

interface ToastEntry {
  id: number;
  tone: ToastTone;
  message: string;
  detail?: string | null;
}

export interface ToastApi {
  success: (message: string) => void;
  info: (message: string) => void;
  error: (message: string, detail?: string | null) => void;
  apiError: (error: unknown) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const DISMISS_AFTER_MS = 6000;

const toneStyles: Record<ToastTone, string> = {
  success: 'border-primary/30 bg-surface text-ink',
  info: 'border-gold/60 bg-surface text-ink',
  error: 'border-danger/40 bg-surface text-ink',
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  if (tone === 'success') return <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-primary" />;
  if (tone === 'error') return <CircleAlert aria-hidden="true" className="size-6 shrink-0 text-danger" />;
  return <Info aria-hidden="true" className="size-6 shrink-0 text-gold-strong" />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const describeError = useErrorMessage();
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string, detail?: string | null) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-3), { id, tone, message, detail }]);
      window.setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      info: (message) => push('info', message),
      error: (message, detail) => push('error', message, detail),
      apiError: (error) => {
        if (toApiError(error).isCancelled) {
          return;
        }

        const description = describeError(error);
        push('error', description.message, description.detail);
      },
    }),
    [push, describeError],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-3 px-4 sm:items-end sm:px-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border p-4 shadow-raised animate-rise',
              toneStyles[toast.tone],
            )}
          >
            <ToastIcon tone={toast.tone} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-base font-semibold leading-7">{toast.message}</p>
              {toast.detail ? (
                <p dir="auto" className="text-sm leading-6 text-ink-muted">
                  {toast.detail}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={t('a11y.dismiss')}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-mist"
              onClick={() => dismiss(toast.id)}
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used inside ToastProvider.');
  }

  return context;
}
