import { EllipsisVertical, Pencil, Plus, ScanEye, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CountryLabel } from '@/modules/countries';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { languageAttributes } from '@/i18n/languages';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { RowActions } from '@/shared/components/admin/RowActions';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, DropdownMenu, ErrorState, FilterSelect, FilterToggle, LinkButton, Pagination, SearchInput } from '@/shared/ui';
import type { Column, MenuItem } from '@/shared/ui';

import { availableContentActions, CONTENT_STATUS_TONES } from '../constants/workflow';
import { useAdminContentList, useContentAction, useContentFeatured, useDeleteContent } from '../hooks/useAdminContent';
import { CONTENT_STATUSES, CONTENT_TYPES, isContentType, LIBRARY_CONTENT_TYPES } from '../types/content.types';
import type { AdminContent, ContentStatus, ContentType } from '../types/content.types';

const FILTER_KEYS = ['q', 'type', 'status', 'station', 'submitted', 'representative', 'featured'] as const;

function isContentStatus(value: string): value is ContentStatus {
  return (CONTENT_STATUSES as readonly string[]).includes(value);
}

export interface AdminContentPageProps {
  /** `library` is the digital library section: the same list, limited to books and articles. */
  scope?: 'all' | 'library';
}

export function AdminLibraryPage() {
  return <AdminContentPage scope="library" />;
}

export function AdminContentPage({ scope = 'all' }: AdminContentPageProps) {
  const { t } = useTranslation(['admin', 'common']);
  const isLibrary = scope === 'library';
  const typeOptions = isLibrary ? LIBRARY_CONTENT_TYPES : CONTENT_TYPES;
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.contentManage);
  const canPublish = permissions.has(PERMISSIONS.contentPublish);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [deleting, setDeleting] = useState<AdminContent | null>(null);
  const stations = useStationOptions();
  const runAction = useContentAction();
  const featured = useContentFeatured();
  const remove = useDeleteContent();

  const chosenType: ContentType | undefined = isContentType(filters.type) && typeOptions.includes(filters.type) ? filters.type : undefined;
  // The API filters by one type, so the library always shows one of its two.
  const activeType = chosenType ?? (isLibrary ? LIBRARY_CONTENT_TYPES[0] : undefined);
  const pageTitle = isLibrary ? t('nav.library') : t('nav.content');

  const content = useAdminContentList({
    search: filters.q || undefined,
    type: activeType,
    status: isContentStatus(filters.status) ? filters.status : undefined,
    stationId: filters.station || undefined,
    submitted: filters.submitted === 'true' ? true : filters.submitted === 'false' ? false : undefined,
    representativeId: filters.representative || undefined,
    featured: filters.featured === 'true' ? true : undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminContent>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex items-start gap-2">
          {row.isFeatured ? <Star aria-label={t('common:fields.featured')} className="mt-1 size-4 shrink-0 fill-gold text-gold" /> : null}
          <span className="flex min-w-0 flex-col gap-1">
            <Link to={`/admin/content/${row.id}`} {...languageAttributes(row.languageCode)} className="font-bold text-primary hover:underline">
              {row.title}
            </Link>
            {row.representativeId ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
                <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-gold-strong" />
                {t('content.fromRepresentative', { name: row.representativeName ?? '' })}
                {row.countryCode ? <CountryLabel code={row.countryCode} flagClassName="w-5" /> : null}
              </span>
            ) : null}
          </span>
        </span>
      ),
    },
    { key: 'type', header: t('common:fields.type'), cell: (row) => t(`common:enums.contentType.${row.type}`) },
    { key: 'station', header: t('common:fields.station'), cell: (row) => <span dir="auto">{row.stationName}</span> },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={CONTENT_STATUS_TONES[row.status]}>{t(`common:enums.contentStatus.${row.status}`)}</Badge>,
    },
    {
      key: 'language',
      header: t('common:fields.language'),
      cell: (row) => <TranslationBadges codes={row.translationLanguages} source={row.languageCode} />,
    },
    { key: 'publishedAt', header: t('common:fields.publishedAt'), cell: (row) => (row.publishedAt ? format.date(row.publishedAt) : t('common:state.notProvided')) },
    { key: 'views', header: t('common:fields.views'), cell: (row) => format.number(row.viewCount) },
  ];

  const menuFor = (row: AdminContent): MenuItem[] => {
    // Sending an item back takes a note for its author, which is written on the page of the item.
    const items: MenuItem[] = availableContentActions(row.status, permissions.has)
      .filter((action) => action !== 'requestChanges')
      .map((action) => ({
      key: action,
      label: t(`content.actions.${action}`),
      onSelect: () => runAction.mutate({ id: row.id, action }),
    }));

    if (canPublish && row.status !== 'Archived') {
      items.push({
        key: 'feature',
        label: row.isFeatured ? t('content.actions.unfeature') : t('content.actions.feature'),
        onSelect: () => featured.mutate({ id: row.id, isFeatured: !row.isFeatured }),
      });
    }

    return items;
  };

  return (
    <AdminPage
      title={pageTitle}
      description={isLibrary ? t('content.librarySubtitle') : t('content.subtitle')}
      actions={
        canManage ? (
          <LinkButton
            to={isLibrary && activeType ? `/admin/content/new?type=${activeType}` : '/admin/content/new'}
            variant="primary"
            icon={<Plus aria-hidden="true" className="size-5" />}
          >
            {t('content.add')}
          </LinkButton>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('content.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.type')}
          value={activeType ?? ''}
          onValueChange={(value) => setFilter('type', value)}
          allLabel={isLibrary ? undefined : t('common:fields.all')}
          options={typeOptions.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={CONTENT_STATUSES.map((value) => ({ value, label: t(`common:enums.contentStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.station')}
          value={filters.station}
          onValueChange={(value) => setFilter('station', value)}
          allLabel={t('common:fields.all')}
          options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
          className="lg:max-w-72"
        />
        <FilterSelect
          label={t('content.source')}
          value={filters.submitted === 'true' || filters.submitted === 'false' ? filters.submitted : ''}
          onValueChange={(value) => setFilter('submitted', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'true', label: t('content.sourceRepresentatives') },
            { value: 'false', label: t('content.sourceEditors') },
          ]}
        />
        <FilterToggle label={t('content.featuredOnly')} checked={filters.featured === 'true'} onCheckedChange={(checked) => setFilter('featured', checked ? 'true' : '')} />
      </AdminToolbar>

      {filters.representative ? (
        <FormNotice tone="info">
          <span className="flex flex-wrap items-center gap-3">
            {t('content.oneRepresentative')}
            <Button variant="outline" size="sm" onClick={() => setFilter('representative', '')}>
              {t('content.showAll')}
            </Button>
          </span>
        </FormNotice>
      ) : null}

      {content.isError ? (
        <ErrorState error={content.error} onRetry={() => void content.refetch()} />
      ) : (
        <>
          <DataTable
            caption={pageTitle}
            columns={columns}
            rows={content.data?.items}
            rowKey={(row) => row.id}
            loading={content.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('content.empty')}
            emptyDescription={hasFilters ? undefined : t('content.emptyHint')}
            actions={(row) => {
              const menu = menuFor(row);

              return (
                <>
                  <RowActions
                    actions={[
                      {
                        key: 'open',
                        label: canManage ? t('common:actions.edit') : t('common:actions.view'),
                        icon: canManage ? <Pencil aria-hidden="true" className="size-5" /> : <ScanEye aria-hidden="true" className="size-5" />,
                        to: `/admin/content/${row.id}`,
                      },
                    ]}
                  />
                  {menu.length > 0 ? (
                    <DropdownMenu
                      label={t('content.workflowTitle')}
                      items={menu}
                      triggerClassName="inline-flex size-10 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist"
                      trigger={<EllipsisVertical aria-hidden="true" className="size-5" />}
                    />
                  ) : null}
                  <RowActions
                    actions={[
                      {
                        key: 'delete',
                        label: t('common:actions.delete'),
                        icon: <Trash2 aria-hidden="true" className="size-5" />,
                        tone: 'danger',
                        hidden: !canManage,
                        onClick: () => setDeleting(row),
                      },
                    ]}
                  />
                </>
              );
            }}
          />
          {content.data ? (
            <Pagination page={content.data.page} totalPages={content.data.totalPages} totalCount={content.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={t('common:confirm.deleteTitle')}
        body={deleting ? t('common:confirm.deleteBody', { name: deleting.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            remove.mutate(deleting.id, { onSettled: () => setDeleting(null) });
          }
        }}
      />
    </AdminPage>
  );
}
