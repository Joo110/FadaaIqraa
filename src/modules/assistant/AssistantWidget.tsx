import { Sparkles, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { cn } from '@/shared/utils/cn';

import { useAssistantStatus } from './useAssistantStatus';

// The conversation and its window are fetched the first time the assistant is opened, in one piece.
const AssistantSession = lazy(() => import('./AssistantSession').then((module) => ({ default: module.AssistantSession })));

/**
 * The round button at the corner of every page that opens the assistant. It is there only while the platform has
 * the assistant switched on; the window and everything it needs are fetched the first time it is opened.
 */
export function AssistantWidget() {
  const { t } = useTranslation('common');
  const status = useAssistantStatus();
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);

  // A platform that switches the assistant off closes the window of whoever has it open.
  useEffect(() => {
    if (status.data && !status.data.enabled) {
      setOpen(false);
    }
  }, [status.data]);

  if (!status.data?.enabled) {
    return null;
  }

  return (
    <ErrorBoundary fallback={null}>
      {started ? (
        <Suspense fallback={null}>
          <AssistantSession open={open} onClose={close} />
        </Suspense>
      ) : null}
      <button
        ref={button}
        type="button"
        data-testid="assistant-launcher"
        aria-label={t(open ? 'assistant.close' : 'assistant.open')}
        title={t(open ? 'assistant.close' : 'assistant.open')}
        aria-expanded={open}
        onClick={() => {
          setStarted(true);
          setOpen((value) => !value);
        }}
        className={cn(
          'fixed bottom-5 end-5 z-[80] max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))] inline-flex size-14 items-center justify-center rounded-full border-2 border-gold bg-primary text-gold shadow-raised transition-transform hover:scale-105',
          // On a phone the open window covers the screen and has a close button of its own.
          open && 'max-sm:hidden',
        )}
      >
        {open ? <X aria-hidden="true" className="size-6" /> : <Sparkles aria-hidden="true" className="size-6" />}
      </button>
    </ErrorBoundary>
  );
}
