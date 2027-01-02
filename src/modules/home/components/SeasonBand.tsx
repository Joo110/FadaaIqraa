import { MoonStar } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useActiveHubs } from '@/modules/hubs/hooks/useHubs';
import { LinkButton } from '@/shared/ui/Button';

import type { HomeSeason } from '../types/home.types';

/**
 * A band under the hero while a season the dashboard switched on lasts. It greets the visitor and leads to the page
 * of the season when that page has something to show. A season this interface does not know draws nothing.
 */
export function SeasonBand({ season }: { season: HomeSeason | null | undefined }) {
  const { t } = useTranslation('home');
  const { keys } = useActiveHubs();

  if (season?.key !== 'ramadan') {
    return null;
  }

  return (
    <section aria-label={t('season.ramadan.title')} className="border-y border-gold/30 bg-deep-raised text-white">
      <div className="container-page flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-gold/50 text-gold">
            <MoonStar aria-hidden="true" className="size-6" />
          </span>
          <div className="flex flex-col">
            <h2 className="text-xl font-bold text-gold">{t('season.ramadan.title')}</h2>
            <p className="text-base text-on-deep-muted">{t('season.ramadan.body')}</p>
          </div>
        </div>
        {keys.has('ramadan') ? (
          <LinkButton to="/ramadan" variant="gold">
            {t('season.ramadan.open')}
          </LinkButton>
        ) : null}
      </div>
    </section>
  );
}
