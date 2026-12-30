import { Inbox, RefreshCw, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { cn } from '@/shared/utils/cn';

import { Button } from './Button';

type Tone = 'light' | 'dark';

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block size-8 animate-spin rounded-full border-3 border-gold border-t-transparent', className)} />;
}

export function PageLoader({ tone = 'light' }: { tone?: Tone }) {
  const { t } = useTranslation();

  return (
    <div role="status" className={cn('flex min-h-[45vh] flex-col items-center justify-center gap-4', tone === 'dark' ? 'text-white' : 'text-primary')}>
      <Spinner />
      <span className="text-base font-medium">{t('state.loading')}</span>
    </div>
  );
}

export function Skeleton({ className, tone = 'light' }: { className?: string; tone?: Tone }) {
  return <div aria-hidden="true" className={cn(tone === 'dark' ? 'skeleton-on-deep' : 'skeleton', className)} />;
}

export function CardGridSkeleton({ count = 8, tone = 'light', className }: { count?: number; tone?: Tone; className?: string }) {
  const { t } = useTranslation();

  return (
    <div role="status" aria-label={t('state.loading')} className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', className)}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-3">
          <Skeleton tone={tone} className="aspect-video w-full" />
          <Skeleton tone={tone} className="h-5 w-3/4" />
          <Skeleton tone={tone} className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: Tone;
  className?: string;
}

export function EmptyState({ title, description, icon, action, tone = 'light', className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed px-6 py-12 text-center',
        tone === 'dark' ? 'border-gold/30 text-white' : 'border-primary/25 bg-mist/40 text-ink',
        className,
      )}
    >
      <span className={cn('flex size-14 items-center justify-center rounded-full', tone === 'dark' ? 'bg-white/10 text-gold' : 'bg-surface text-primary shadow-card')}>
        {icon ?? <Inbox aria-hidden="true" className="size-7" />}
      </span>
      <p className="text-xl font-bold">{title}</p>
      {description ? <p className={cn('max-w-xl text-base', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted')}>{description}</p> : null}
      {action}
    </div>
  );
}

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  tone?: Tone;
  className?: string;
}

export function ErrorState({ error, onRetry, tone = 'light', className }: ErrorStateProps) {
  const { t } = useTranslation();
  const describeError = useErrorMessage();
  const description = describeError(error);

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-3xl border px-6 py-12 text-center',
        tone === 'dark' ? 'border-white/15 bg-white/5 text-white' : 'border-danger/25 bg-danger-soft/60 text-ink',
        className,
      )}
    >
      <span className={cn('flex size-14 items-center justify-center rounded-full', tone === 'dark' ? 'bg-white/10 text-gold' : 'bg-surface text-danger shadow-card')}>
        <TriangleAlert aria-hidden="true" className="size-7" />
      </span>
      <p className="text-xl font-bold">{t('errors.title')}</p>
      <p className={cn('max-w-xl text-base', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted')}>{description.message}</p>
      {description.detail ? (
        <p dir="auto" className="max-w-xl text-sm text-ink-muted">
          {t('errors.serverDetail')}: {description.detail}
        </p>
      ) : null}
      {description.reference ? (
        <p className="text-sm text-ink-muted">
          {t('errors.reference')}: <span dir="ltr">{description.reference}</span>
        </p>
      ) : null}
      {onRetry ? (
        <Button variant={tone === 'dark' ? 'outlineLight' : 'outline'} onClick={onRetry} icon={<RefreshCw aria-hidden="true" className="size-4" />}>
          {t('actions.retry')}
        </Button>
      ) : null}
    </div>
  );
}
