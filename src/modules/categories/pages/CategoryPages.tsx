import { useTranslation } from 'react-i18next';

import { CategoryManager } from '../components/CategoryManager';

export function AdminStationCategoriesPage() {
  const { t } = useTranslation('admin');

  return <CategoryManager kind="station" title={t('nav.stationCategories')} description={t('categories.stationSubtitle')} />;
}

export function AdminContentCategoriesPage() {
  const { t } = useTranslation('admin');

  return <CategoryManager kind="content" title={t('nav.contentCategories')} description={t('categories.contentSubtitle')} />;
}

export function AdminQuestionCategoriesPage() {
  const { t } = useTranslation('admin');

  return <CategoryManager kind="question" title={t('nav.questionCategories')} description={t('categories.questionSubtitle')} />;
}
