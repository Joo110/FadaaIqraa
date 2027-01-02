import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { ContentBrowser, CONTENT_TYPES, useContentCategories } from '@/modules/content';
import type { ContentType } from '@/modules/content';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';

/** Everything that is listed as content. A live broadcast has its own page, so it is not a kind to browse here. */
const DISCOVER_TYPES: readonly ContentType[] = CONTENT_TYPES.filter((type) => type !== 'LiveBroadcast');

/**
 * The whole catalogue in one place: every kind of content, narrowed by kind, category, language and order. The
 * sections of the home page lead here with their own filters already set.
 */
export function DiscoverPage() {
  const { t } = useTranslation(['media', 'navigation']);
  const categories = useContentCategories();
  const sections = useMemo(() => (categories.data ?? []).map((category) => ({ value: category.id, label: category.name })), [categories.data]);

  return (
    <>
      <Seo title={t('discover.title')} description={t('discover.subtitle')} />
      <PageHero title={t('discover.title')} subtitle={t('discover.subtitle')} breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('discover.title') }]} />
      <div className="container-page py-10 sm:py-14">
        <ContentBrowser label={t('discover.title')} types={DISCOVER_TYPES} allowAllTypes sections={sections} sectionsPending={categories.isPending} catalogue />
      </div>
    </>
  );
}
