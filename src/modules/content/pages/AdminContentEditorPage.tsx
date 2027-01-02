import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useAdminSeries, useEpisodeChange } from '@/modules/series/hooks/useAdminSeries';
import { AdminPage } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { ErrorState, LinkButton, PageLoader } from '@/shared/ui';

import { ContentForm } from '../components/ContentForm';
import { ContentWorkflowPanel } from '../components/ContentWorkflowPanel';
import { useAdminContent } from '../hooks/useAdminContent';
import { isContentType } from '../types/content.types';

function BackLink({ seriesId }: { seriesId?: string | null }) {
  const { t } = useTranslation(['admin', 'common']);

  return (
    <LinkButton
      to={seriesId ? `/admin/series/${seriesId}` : '/admin/content'}
      variant="outline"
      icon={<ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />}
    >
      {seriesId ? t('series.backToSeries') : t('content.backToList')}
    </LinkButton>
  );
}

/**
 * Creates an item. Opened from a season of a series (`?series=&season=`), the new item becomes the last episode of
 * that season as soon as it is saved, and takes the station, section and language of the series as its defaults.
 */
export function AdminContentCreatePage() {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const permissions = usePermissions();
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type');
  const seriesId = searchParams.get('series');
  const seasonId = searchParams.get('season');
  const series = useAdminSeries(seriesId ?? undefined);
  const place = useEpisodeChange();
  const season = series.data?.seasons?.find((item) => item.id === seasonId) ?? null;

  if (seriesId && series.isPending) {
    return <PageLoader />;
  }

  return (
    <AdminPage title={season ? t('series.episodes.addNew') : t('content.add')} description={t('content.addSubtitle')} actions={<BackLink seriesId={season ? seriesId : null} />}>
      {season && series.data ? (
        <FormNotice tone="info">
          {t('series.episodes.newNotice', { number: season.number })} <bdi className="font-bold">{series.data.title}</bdi>
        </FormNotice>
      ) : null}
      <ContentForm
        content={null}
        initialType={isContentType(requestedType) ? requestedType : undefined}
        defaults={season && series.data ? { stationId: series.data.stationId, categoryId: series.data.categoryId, languageId: series.data.languageId } : undefined}
        canManage={permissions.has(PERMISSIONS.contentManage)}
        onSaved={(saved) => {
          const open = () => void navigate(`/admin/content/${saved.id}`, { replace: true });

          if (season && seriesId) {
            // The item is saved either way; when it cannot take its place the editor opens and the reason is shown.
            place.mutate({ kind: 'place', seriesId, contentId: saved.id, request: { seasonId: season.id } }, { onSettled: open });
          } else {
            open();
          }
        }}
      />
    </AdminPage>
  );
}

export function AdminContentEditPage() {
  const { t } = useTranslation('admin');
  const { id } = useParams();
  const permissions = usePermissions();
  const content = useAdminContent(id);

  if (content.isPending) {
    return <PageLoader />;
  }

  if (content.isError) {
    return (
      <AdminPage title={t('content.edit')} actions={<BackLink />}>
        <ErrorState error={content.error} onRetry={() => void content.refetch()} />
      </AdminPage>
    );
  }

  return (
    <AdminPage title={t('content.edit')} description={content.data.title} actions={<BackLink />}>
      <ContentWorkflowPanel content={content.data} />
      <ContentForm key={content.data.id} content={content.data} canManage={permissions.has(PERMISSIONS.contentManage)} onSaved={() => undefined} />
    </AdminPage>
  );
}
