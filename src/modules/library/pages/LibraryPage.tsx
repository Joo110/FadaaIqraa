import { useTranslation } from 'react-i18next';

import { ContentBrowser } from '@/modules/content';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';

import { useLibraryCategories } from '../hooks/useLibraryCategories';

const LIBRARY_TYPES = ['Book', 'Article'] as const;

export function LibraryPage() {
  const { t } = useTranslation(['library', 'navigation']);
  const categories = useLibraryCategories();

  return (
    <>
      <Seo title={t('title')} description={t('subtitle')} />
      <PageHero title={t('title')} subtitle={t('subtitle')} breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('title') }]} />
      <div className="bg-mist/40">
        <div className="container-page py-10 sm:py-14">
          <ContentBrowser label={t('listLabel')} types={LIBRARY_TYPES} sections={categories} />
        </div>
      </div>
    </>
  );
}
