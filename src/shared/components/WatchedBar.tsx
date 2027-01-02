import { useTranslation } from 'react-i18next';

import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';

export interface WatchedAmount {
  positionSeconds: number;
  durationSeconds: number;
}

/** How much of an item the member watched, as a share of its length between 0 and 100. */
export function watchedPercent({ positionSeconds, durationSeconds }: WatchedAmount): number {
  return durationSeconds > 0 ? Math.min(100, Math.max(0, Math.round((positionSeconds / durationSeconds) * 100))) : 0;
}

/** The thin line on a card that shows how far the member got; the share is also said in words for a screen reader. */
export function WatchedBar({ progress, className }: { progress: WatchedAmount; className?: string }) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const percent = watchedPercent(progress);

  if (progress.durationSeconds <= 0) {
    return null;
  }

  return (
    <span className={cn('pointer-events-none block h-1.5 w-full overflow-hidden bg-white/30', className)}>
      <span className="block h-full bg-gold" style={{ width: `${percent}%` }} />
      <span className="sr-only">{t('library.watchedShare', { formatted: format.number(percent) })}</span>
    </span>
  );
}
