import { Archive, ArchiveRestore, ChevronRight, CircleCheck, ExternalLink, Star, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CONTENT_STATUS_TONES } from '@/modules/content/constants/workflow';
import { AdminCard, AdminPage, DetailList } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, ErrorState, LinkButton, PageLoader } from '@/shared/ui';

import { SeasonsManager } from '../components/SeasonsManager';
import { SeriesForm } from '../components/SeriesForm';
import { availableSeriesActions } from '../constants/workflow';
import { useAdminSeries, useDeleteSeries, useSeriesAction } from '../hooks/useAdminSeries';
import type { AdminSeries, SeriesWorkflowAction } from '../types/series.types';

const ACTION_ICONS: Record<SeriesWorkflowAction, ReactNode> = {
  publish: <CircleCheck aria-hidden="true" className="size-4" />,
  unpublish: <Undo2 aria-hidden="true" className="size-4 rtl:-scale-x-100" />,
  archive: <Archive aria-hidden="true" className="size-4" />,
  restore: <ArchiveRestore aria-hidden="true" className="size-4" />,
};

function BackLink() {
  const { t } = useTranslation('admin');

  return (
    <LinkButton to="/admin/series" variant="outline" icon={<ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />}>
      {t('series.backToList')}
    </LinkButton>
  );
}

function SeriesWorkflowPanel({ series }: { series: AdminSeries }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const runAction = useSeriesAction();
  const remove = useDeleteSeries();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const actions = availableSeriesActions(series.status, permissions.has);
  const missing = t('common:state.notProvided');
  const published = (series.seasons ?? []).reduce((count, season) => count + season.episodes.filter((episode) => episode.status === 'Published').length, 0);

  return (
    <AdminCard title={t('content.workflowTitle')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={CONTENT_STATUS_TONES[series.status]}>{t(`common:enums.contentStatus.${series.status}`)}</Badge>
        {series.isFeatured ? (
          <Badge tone="gold" icon={<Star aria-hidden="true" className="size-3.5" />}>
            {t('common:fields.featured')}
          </Badge>
        ) : null}
      </div>
      <DetailList
        items={[
          { label: t('common:fields.publishedAt'), value: series.publishedAt ? format.dateTime(series.publishedAt) : missing },
          { label: t('series.episodes.heading'), value: t('series.episodes.publishedOf', { published: format.number(published), total: format.number(series.episodeCount) }) },
          { label: t('common:fields.createdAt'), value: format.dateTime(series.createdAt) },
          { label: t('common:fields.updatedAt'), value: series.updatedAt ? format.dateTime(series.updatedAt) : missing },
        ]}
      />
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {actions.map((action) => (
          <Button
            key={action}
            size="sm"
            variant={action === 'publish' ? 'primary' : 'outline'}
            icon={ACTION_ICONS[action]}
            loading={runAction.isPending && runAction.variables?.action === action}
            disabled={runAction.isPending}
            onClick={() => runAction.mutate({ id: series.id, action })}
          >
            {t(`content.actions.${action}`)}
          </Button>
        ))}
        {series.status === 'Published' ? (
          <LinkButton to={`/series/${encodeURIComponent(series.slug)}`} size="sm" variant="ghost" icon={<ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />}>
            {t('content.publicPage')}
          </LinkButton>
        ) : null}
        {permissions.has(PERMISSIONS.contentManage) ? (
          <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => setConfirmDelete(true)}>
            {t('common:actions.delete')}
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title={t('common:confirm.deleteTitle')}
        body={t('series.deleteBody', { name: series.title })}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(series.id, { onSuccess: () => void navigate('/admin/series'), onSettled: () => setConfirmDelete(false) })}
      />
    </AdminCard>
  );
}

export function AdminSeriesCreatePage() {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const permissions = usePermissions();

  return (
    <AdminPage title={t('series.add')} description={t('series.addSubtitle')} actions={<BackLink />}>
      <SeriesForm series={null} canManage={permissions.has(PERMISSIONS.contentManage)} onSaved={(saved) => void navigate(`/admin/series/${saved.id}`, { replace: true })} />
    </AdminPage>
  );
}

export function AdminSeriesEditPage() {
  const { t } = useTranslation('admin');
  const { id } = useParams();
  const permissions = usePermissions();
  const series = useAdminSeries(id);
  const canManage = permissions.has(PERMISSIONS.contentManage);

  if (series.isPending) {
    return <PageLoader />;
  }

  if (series.isError) {
    return (
      <AdminPage title={t('series.edit')} actions={<BackLink />}>
        <ErrorState error={series.error} onRetry={() => void series.refetch()} />
      </AdminPage>
    );
  }

  return (
    <AdminPage title={t('series.edit')} description={series.data.title} actions={<BackLink />}>
      <SeriesWorkflowPanel series={series.data} />
      <SeasonsManager series={series.data} canManage={canManage} />
      <SeriesForm key={series.data.id} series={series.data} canManage={canManage} onSaved={() => undefined} />
    </AdminPage>
  );
}
