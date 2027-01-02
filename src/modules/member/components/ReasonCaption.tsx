import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useRegionName } from '@/modules/countries/hooks/useCountries';
import { cn } from '@/shared/utils/cn';

export interface ReasonCaptionProps {
  reason: string;
  /** The channel, the topic or the country code the reason is about. */
  subject?: string | null;
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * One line under a recommended item that says which rule chose it: a followed channel or scholar, a series the
 * member is watching, a topic they chose, what they watched, their country, or simply what is popular.
 */
export function ReasonCaption({ reason, subject, tone = 'light', className }: ReasonCaptionProps) {
  const { t } = useTranslation('home');
  const regionName = useRegionName();
  const named = subject?.trim() || null;

  const text = (() => {
    switch (reason) {
      case 'followed_person':
        return t('recommended.reasons.followedPerson');
      case 'followed_channel':
        return named ? t('recommended.reasons.followedChannel', { subject: named }) : t('recommended.reasons.followedChannelPlain');
      case 'series':
        return t('recommended.reasons.series');
      case 'interest':
        return named ? t('recommended.reasons.interest', { subject: named }) : t('recommended.reasons.interestPlain');
      case 'history':
        return named ? t('recommended.reasons.history', { subject: named }) : t('recommended.reasons.historyPlain');
      case 'country':
        return named ? t('recommended.reasons.country', { country: regionName(named) ?? named }) : t('recommended.reasons.countryPlain');
      default:
        return t('recommended.reasons.popular');
    }
  })();

  return (
    <p className={cn('flex items-center gap-1.5 px-1 text-sm font-medium', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted', className)}>
      <Sparkles aria-hidden="true" className={cn('size-4 shrink-0', tone === 'dark' ? 'text-gold' : 'text-gold-strong')} />
      <span className="min-w-0 truncate">
        <bdi>{text}</bdi>
      </span>
    </p>
  );
}
