import { ArrowDown, ArrowUp, EllipsisVertical, Headphones, ListMusic, Pencil, Play, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { thumbnailUrl } from '@/modules/mediaLibrary';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { QueryState } from '@/shared/components/QueryState';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, DropdownMenu, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column, MenuItem } from '@/shared/ui';
import { formatDuration } from '@/shared/utils/format';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { EpisodeDialog, PodcastCategoryDialog, PodcastDialog, ScheduleEpisodeDialog } from '../components/PodcastDialogs';
import {
  useAdminEpisodes,
  useAdminPodcast,
  useAdminPodcastCategories,
  useAdminPodcasts,
  useDeleteEpisode,
  useDeletePodcast,
  useDeletePodcastCategory,
  useEpisodeFeatured,
  useEpisodePublished,
  usePodcastFeatured,
  usePodcastPublished,
  useReorderEpisodes,
} from '../hooks/useAdminPodcasts';
import { episodeStateOf, isPublicationStatus, PUBLICATION_STATUSES } from '../types/podcast.types';
import type { AdminEpisode, AdminPodcast, EpisodeState, PodcastCategory, PublicationStatus } from '../types/podcast.types';

const DROPDOWN_TRIGGER = 'inline-flex size-10 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist';
const MENU_ICON = <EllipsisVertical aria-hidden="true" className="size-5" />;

function PublicationBadge({ status }: { status: PublicationStatus }) {
  const { t } = useTranslation('common');

  return <Badge tone={status === 'Published' ? 'green' : 'neutral'}>{t(`enums.contentStatus.${status}`)}</Badge>;
}

type CategoryDialogState = { kind: 'create' } | { kind: 'edit'; category: PodcastCategory } | { kind: 'delete'; category: PodcastCategory } | null;

/** The categories that podcasts and live broadcasts are filed under. */
export function AdminPodcastCategoriesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const canManage = usePermissions().has(PERMISSIONS.podcastsManage);
  const categories = useAdminPodcastCategories();
  const remove = useDeletePodcastCategory();
  const [dialog, setDialog] = useState<CategoryDialogState>(null);
  const nextDisplayOrder = Math.max(0, ...(categories.data ?? []).map((category) => category.displayOrder)) + 1;

  const columns: Column<PodcastCategory>[] = [
    { key: 'name', header: t('common:fields.name'), primary: true, cell: (row) => <LocalizedName name={row.name} original={row.nameAr} /> },
    { key: 'slug', header: t('common:fields.slug'), cell: (row) => <span dir="ltr">{row.slug}</span> },
    { key: 'translations', header: t('common:translations.column'), cell: (row) => <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" /> },
    { key: 'podcasts', header: t('nav.podcasts'), cell: (row) => format.number(row.podcastCount) },
    { key: 'broadcasts', header: t('nav.live'), cell: (row) => format.number(row.broadcastCount) },
    { key: 'order', header: t('common:fields.displayOrder'), cell: (row) => format.number(row.displayOrder) },
    {
      key: 'active',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={row.isActive ? 'green' : 'neutral'}>{row.isActive ? t('common:fields.active') : t('common:fields.inactive')}</Badge>,
    },
  ];

  return (
    <AdminPage
      title={t('nav.podcastCategories')}
      description={t('podcasts.categoriesSubtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('categories.add')}
          </Button>
        ) : null
      }
    >
      {categories.isError ? (
        <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />
      ) : (
        <DataTable
          caption={t('nav.podcastCategories')}
          columns={columns}
          rows={categories.data}
          rowKey={(row) => row.id}
          loading={categories.isPending}
          emptyTitle={t('common:state.empty')}
          actions={
            canManage
              ? (row) => (
                  <RowActions
                    actions={[
                      { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'edit', category: row }) },
                      { key: 'delete', label: t('common:actions.delete'), icon: <Trash2 aria-hidden="true" className="size-5" />, tone: 'danger', onClick: () => setDialog({ kind: 'delete', category: row }) },
                    ]}
                  />
                )
              : undefined
          }
        />
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <PodcastCategoryDialog
          key={dialog.kind === 'edit' ? dialog.category.id : 'new'}
          category={dialog.kind === 'edit' ? dialog.category : null}
          nextDisplayOrder={nextDisplayOrder}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.category.name }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.category.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}

const PODCAST_FILTERS = ['q', 'status', 'category'] as const;

type PodcastDialogState = { kind: 'create' } | { kind: 'edit'; podcast: AdminPodcast } | { kind: 'delete'; podcast: AdminPodcast } | null;

/** Every podcast in every status, with what an editor may do with each. Its episodes are on its own page. */
export function AdminPodcastsPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.podcastsManage);
  const canPublish = permissions.has(PERMISSIONS.podcastsPublish);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(PODCAST_FILTERS);
  const [dialog, setDialog] = useState<PodcastDialogState>(null);
  const categories = useAdminPodcastCategories();
  const publish = usePodcastPublished();
  const feature = usePodcastFeatured();
  const remove = useDeletePodcast();

  const podcasts = useAdminPodcasts({
    search: filters.q || undefined,
    status: isPublicationStatus(filters.status) ? filters.status : undefined,
    categoryId: filters.category || undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminPodcast>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-3">
          {row.coverImageUrl ? <img src={thumbnailUrl(row.coverImageUrl, 160)} alt="" loading="lazy" decoding="async" className="size-12 shrink-0 rounded-lg object-cover" /> : null}
          {row.isFeatured ? <Star aria-label={t('common:fields.featured')} className="size-4 shrink-0 fill-gold text-gold" /> : null}
          <Link to={`/admin/podcasts/${row.id}`} className="hover:underline">
            <LocalizedName name={row.title} original={row.titleAr} />
          </Link>
        </span>
      ),
    },
    { key: 'category', header: t('common:fields.category'), cell: (row) => <bdi>{row.categoryName ?? t('common:fields.none')}</bdi> },
    { key: 'episodes', header: t('podcasts.episodesTitle'), cell: (row) => format.number(row.episodeCount) },
    { key: 'status', header: t('common:fields.status'), cell: (row) => <PublicationBadge status={row.status} /> },
    { key: 'translations', header: t('common:translations.column'), cell: (row) => <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" /> },
  ];

  const menuFor = (row: AdminPodcast): MenuItem[] =>
    canPublish
      ? [
          {
            key: 'publish',
            label: row.status === 'Published' ? t('common:actions.unpublish') : t('common:actions.publish'),
            onSelect: () => publish.mutate({ id: row.id, published: row.status !== 'Published' }),
          },
          {
            key: 'feature',
            label: row.isFeatured ? t('content.actions.unfeature') : t('content.actions.feature'),
            onSelect: () => feature.mutate({ id: row.id, isFeatured: !row.isFeatured }),
          },
        ]
      : [];

  return (
    <AdminPage
      title={t('nav.podcasts')}
      description={t('podcasts.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('podcasts.add')}
          </Button>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('podcasts.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={PUBLICATION_STATUSES.map((value) => ({ value, label: t(`common:enums.contentStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.category')}
          value={filters.category}
          onValueChange={(value) => setFilter('category', value)}
          allLabel={t('common:fields.all')}
          options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
        />
      </AdminToolbar>

      {podcasts.isError ? (
        <ErrorState error={podcasts.error} onRetry={() => void podcasts.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.podcasts')}
            columns={columns}
            rows={podcasts.data?.items}
            rowKey={(row) => row.id}
            loading={podcasts.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('podcasts.empty')}
            emptyDescription={hasFilters ? undefined : t('podcasts.emptyHint')}
            actions={(row) => {
              const menu = menuFor(row);

              return (
                <>
                  <RowActions
                    actions={[
                      { key: 'episodes', label: `${t('podcasts.episodesTitle')}: ${row.title}`, icon: <ListMusic aria-hidden="true" className="size-5" />, to: `/admin/podcasts/${row.id}` },
                      { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, hidden: !canManage, onClick: () => setDialog({ kind: 'edit', podcast: row }) },
                    ]}
                  />
                  {menu.length > 0 ? <DropdownMenu label={t('content.workflowTitle')} items={menu} triggerClassName={DROPDOWN_TRIGGER} trigger={MENU_ICON} /> : null}
                  <RowActions
                    actions={[
                      { key: 'delete', label: t('common:actions.delete'), icon: <Trash2 aria-hidden="true" className="size-5" />, tone: 'danger', hidden: !canManage, onClick: () => setDialog({ kind: 'delete', podcast: row }) },
                    ]}
                  />
                </>
              );
            }}
          />
          {podcasts.data ? <Pagination page={podcasts.data.page} totalPages={podcasts.data.totalPages} totalCount={podcasts.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <PodcastDialog key={dialog.kind === 'edit' ? dialog.podcast.id : 'new'} podcast={dialog.kind === 'edit' ? dialog.podcast : null} onClose={() => setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('podcasts.deleteBody', { name: dialog.podcast.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.podcast.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}

const EPISODE_STATE_TONES: Readonly<Record<EpisodeState, 'neutral' | 'amber' | 'green'>> = { Draft: 'neutral', Scheduled: 'amber', Published: 'green' };

type EpisodeDialogState =
  | { kind: 'create' }
  | { kind: 'edit'; episode: AdminEpisode }
  | { kind: 'schedule'; episode: AdminEpisode }
  | { kind: 'delete'; episode: AdminEpisode }
  | { kind: 'podcast' }
  | null;

function PodcastEpisodes({ podcast }: { podcast: AdminPodcast }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.podcastsManage);
  const canPublish = permissions.has(PERMISSIONS.podcastsPublish);
  const episodes = useAdminEpisodes(podcast.id);
  const publishPodcast = usePodcastPublished();
  const publish = useEpisodePublished();
  const feature = useEpisodeFeatured();
  const reorder = useReorderEpisodes();
  const remove = useDeleteEpisode();
  const [dialog, setDialog] = useState<EpisodeDialogState>(null);
  const rows = episodes.data ?? [];

  const move = (index: number, step: -1 | 1) => {
    const ids = rows.map((row) => row.id);
    const target = index + step;
    const moved = ids[index];
    const other = ids[target];

    if (moved === undefined || other === undefined) {
      return;
    }

    ids[index] = other;
    ids[target] = moved;
    reorder.mutate({ podcastId: podcast.id, ids });
  };

  const columns: Column<AdminEpisode>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-2">
          {row.isFeatured ? <Star aria-label={t('common:fields.featured')} className="size-4 shrink-0 fill-gold text-gold" /> : null}
          <LocalizedName name={row.title} original={row.titleAr} />
        </span>
      ),
    },
    {
      key: 'type',
      header: t('common:fields.type'),
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5">
          {row.mediaType === 'Audio' ? <Headphones aria-hidden="true" className="size-4 text-primary" /> : <Play aria-hidden="true" className="size-4 text-primary" />}
          {t(`common:enums.contentType.${row.mediaType}`)}
        </span>
      ),
    },
    { key: 'duration', header: t('media.duration'), cell: (row) => <bdi dir="ltr">{formatDuration(row.durationSeconds) ?? '—'}</bdi> },
    {
      key: 'state',
      header: t('common:fields.status'),
      cell: (row) => {
        const state = episodeStateOf(row);

        return (
          <span className="flex flex-col items-start gap-1">
            <Badge tone={EPISODE_STATE_TONES[state]}>{state === 'Scheduled' ? t('home.state.scheduled') : t(`common:enums.contentStatus.${state}`)}</Badge>
            {state !== 'Draft' && row.publishAt ? <span className="text-sm text-ink-muted">{format.dateTime(row.publishAt)}</span> : null}
          </span>
        );
      },
    },
    { key: 'plays', header: t('podcasts.plays'), cell: (row) => format.number(row.playCount) },
    { key: 'translations', header: t('common:translations.column'), cell: (row) => <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" /> },
  ];

  const menuFor = (row: AdminEpisode): MenuItem[] => {
    if (!canPublish) {
      return [];
    }

    const state = episodeStateOf(row);
    const items: MenuItem[] = [];

    if (state !== 'Published') {
      items.push({ key: 'publish', label: t('podcasts.episodes.publishNow'), onSelect: () => publish.mutate({ id: row.id, publish: true }) });
    }

    items.push({ key: 'schedule', label: t('podcasts.episodes.scheduleAction'), onSelect: () => setDialog({ kind: 'schedule', episode: row }) });

    if (state !== 'Draft') {
      items.push({ key: 'unpublish', label: t('common:actions.unpublish'), onSelect: () => publish.mutate({ id: row.id, publish: false }) });
    }

    items.push({
      key: 'feature',
      label: row.isFeatured ? t('content.actions.unfeature') : t('content.actions.feature'),
      onSelect: () => feature.mutate({ id: row.id, isFeatured: !row.isFeatured }),
    });

    return items;
  };

  return (
    <AdminPage
      title={podcast.title}
      description={podcast.description ?? undefined}
      actions={
        <>
          <PublicationBadge status={podcast.status} />
          {canPublish ? (
            <Button variant="outline" loading={publishPodcast.isPending} onClick={() => publishPodcast.mutate({ id: podcast.id, published: podcast.status !== 'Published' })}>
              {podcast.status === 'Published' ? t('common:actions.unpublish') : t('common:actions.publish')}
            </Button>
          ) : null}
          {canManage ? (
            <>
              <Button variant="outline" icon={<Pencil aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'podcast' })}>
                {t('podcasts.edit')}
              </Button>
              <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
                {t('podcasts.episodes.add')}
              </Button>
            </>
          ) : null}
        </>
      }
    >
      {podcast.status === 'Draft' ? <FormNotice>{t('podcasts.draftNotice')}</FormNotice> : null}

      {episodes.isError ? (
        <ErrorState error={episodes.error} onRetry={() => void episodes.refetch()} />
      ) : (
        <DataTable
          caption={t('podcasts.episodesTitle')}
          columns={columns}
          rows={episodes.data}
          rowKey={(row) => row.id}
          loading={episodes.isPending}
          emptyTitle={t('podcasts.episodes.empty')}
          actions={(row) => {
            const index = rows.findIndex((candidate) => candidate.id === row.id);
            const menu = menuFor(row);

            return (
              <>
                <RowActions
                  actions={[
                    { key: 'up', label: `${t('stations.moveUp')}: ${row.title}`, icon: <ArrowUp aria-hidden="true" className="size-5" />, hidden: !canManage, disabled: reorder.isPending || index <= 0, onClick: () => move(index, -1) },
                    {
                      key: 'down',
                      label: `${t('stations.moveDown')}: ${row.title}`,
                      icon: <ArrowDown aria-hidden="true" className="size-5" />,
                      hidden: !canManage,
                      disabled: reorder.isPending || index < 0 || index >= rows.length - 1,
                      onClick: () => move(index, 1),
                    },
                    { key: 'edit', label: `${t('common:actions.edit')}: ${row.title}`, icon: <Pencil aria-hidden="true" className="size-5" />, hidden: !canManage, onClick: () => setDialog({ kind: 'edit', episode: row }) },
                  ]}
                />
                {menu.length > 0 ? <DropdownMenu label={`${t('content.workflowTitle')}: ${row.title}`} items={menu} triggerClassName={DROPDOWN_TRIGGER} trigger={MENU_ICON} /> : null}
                <RowActions
                  actions={[
                    { key: 'delete', label: `${t('common:actions.delete')}: ${row.title}`, icon: <Trash2 aria-hidden="true" className="size-5" />, tone: 'danger', hidden: !canManage, onClick: () => setDialog({ kind: 'delete', episode: row }) },
                  ]}
                />
              </>
            );
          }}
        />
      )}

      {dialog?.kind === 'podcast' ? <PodcastDialog podcast={podcast} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <EpisodeDialog key={dialog.kind === 'edit' ? dialog.episode.id : 'new'} podcastId={podcast.id} episode={dialog.kind === 'edit' ? dialog.episode : null} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'schedule' ? <ScheduleEpisodeDialog key={dialog.episode.id} episode={dialog.episode} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.episode.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.episode.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}

/** One podcast in the dashboard: its episodes in the order visitors see them, and everything that can be done with each. */
export function AdminPodcastPage() {
  const { id } = useParams();
  const podcast = useAdminPodcast(id);

  return (
    <QueryState detail query={podcast}>
      {(data) => <PodcastEpisodes podcast={data} />}
    </QueryState>
  );
}
