import { useTranslation } from 'react-i18next';

import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';

import { ContentBrowser } from '../components/ContentBrowser';

const EVENT_TYPES = ['Event'] as const;

export function EventsPage() {
  const { t } = useTranslation(['media', 'navigation']);

  return (
    <>
      <Seo title={t('events.title')} description={t('events.subtitle')} />
      <PageHero
        title={t('events.title')}
        subtitle={t('events.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('events.title') }]}
      />
      <div className="container-page py-10 sm:py-14">
        <ContentBrowser label={t('events.title')} types={EVENT_TYPES} />
      </div>
    </>
  );
}
