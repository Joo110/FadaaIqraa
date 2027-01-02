import { ExternalLink, Eye, EyeOff, Pencil, Plus, Star, StarOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { CountryFlag } from '../components/CountryFlag';
import { CountryFormDialog } from '../components/CountryFormDialog';
import { useAdminCountries, useCountryFlags, useDeleteCountry } from '../hooks/useAdminCountries';
import { CONTINENTS, isContinent } from '../types/country.types';
import type { AdminCountry } from '../types/country.types';

const FILTER_KEYS = ['q', 'continent', 'visible', 'featured'] as const;

type DialogState = { kind: 'create' } | { kind: 'edit'; country: AdminCountry } | { kind: 'delete'; country: AdminCountry } | null;

function usage(country: AdminCountry): number {
  return country.contentCount + country.channelCount + country.peopleCount + country.representativeCount;
}

/** The countries of the platform: which ones the public site shows, which it features, and what their pages say. */
export function AdminCountriesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.countriesManage);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);
  const countries = useAdminCountries({
    search: filters.q || undefined,
    continent: isContinent(filters.continent) ? filters.continent : undefined,
    isActive: filters.visible === 'true' ? true : filters.visible === 'false' ? false : undefined,
    featured: filters.featured === 'true' ? true : undefined,
    page,
    pageSize: 25,
  });
  const flags = useCountryFlags();
  const remove = useDeleteCountry();

  const columns: Column<AdminCountry>[] = [
    {
      key: 'name',
      header: t('common:fields.country'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-3">
          <CountryFlag code={row.code} className="w-9" />
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold text-ink">
              <bdi lang="ar">{row.nameAr}</bdi>
            </span>
            <span className="text-sm text-ink-muted">
              <bdi lang="en">{row.nameEn}</bdi>
              <span aria-hidden="true"> · </span>
              <bdi dir="ltr">{row.code}</bdi>
            </span>
          </span>
        </span>
      ),
    },
    { key: 'continent', header: t('countries.continent'), cell: (row) => t(`common:enums.continent.${row.continent}`) },
    {
      key: 'state',
      header: t('common:fields.visibility'),
      cell: (row) => (
        <span className="flex flex-wrap gap-1.5">
          <Badge tone={row.isActive ? 'green' : 'neutral'}>{row.isActive ? t('common:fields.visible') : t('common:fields.hidden')}</Badge>
          {row.isFeatured ? <Badge tone="gold">{t('common:fields.featured')}</Badge> : null}
        </span>
      ),
    },
    {
      key: 'usage',
      header: t('countries.usage'),
      cell: (row) =>
        usage(row) === 0 ? (
          <span className="text-ink-muted">{t('countries.unused')}</span>
        ) : (
          <span className="text-sm">
            {[
              row.contentCount > 0 ? t('countries.counts.content', { formatted: format.number(row.contentCount) }) : null,
              row.channelCount > 0 ? t('countries.counts.channels', { formatted: format.number(row.channelCount) }) : null,
              row.peopleCount > 0 ? t('countries.counts.people', { formatted: format.number(row.peopleCount) }) : null,
              row.representativeCount > 0 ? t('countries.counts.representatives', { formatted: format.number(row.representativeCount) }) : null,
            ]
              .filter((entry) => entry !== null)
              .join(' · ')}
          </span>
        ),
    },
    {
      key: 'translations',
      header: t('common:translations.column'),
      cell: (row) => <TranslationBadges codes={row.translationLanguages} source="ar" max={4} />,
    },
  ];

  return (
    <AdminPage
      title={t('nav.countries')}
      description={t('countries.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('countries.add')}
          </Button>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('countries.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('countries.continent')}
          value={isContinent(filters.continent) ? filters.continent : ''}
          onValueChange={(value) => setFilter('continent', value)}
          allLabel={t('common:fields.all')}
          options={CONTINENTS.map((value) => ({ value, label: t(`common:enums.continent.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.visibility')}
          value={filters.visible}
          onValueChange={(value) => setFilter('visible', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'true', label: t('common:fields.visible') },
            { value: 'false', label: t('common:fields.hidden') },
          ]}
        />
        <FilterSelect
          label={t('common:fields.featured')}
          value={filters.featured}
          onValueChange={(value) => setFilter('featured', value)}
          allLabel={t('common:fields.all')}
          options={[{ value: 'true', label: t('countries.featuredOnly') }]}
        />
      </AdminToolbar>

      {countries.isError ? (
        <ErrorState error={countries.error} onRetry={() => void countries.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.countries')}
            columns={columns}
            rows={countries.data?.items}
            rowKey={(row) => row.id}
            loading={countries.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('common:state.empty')}
            actions={(row) => (
              <RowActions
                actions={[
                  {
                    key: 'open',
                    label: t('countries.openPage'),
                    icon: <ExternalLink aria-hidden="true" className="size-5" />,
                    hidden: !row.isActive,
                    to: `/countries/${row.slug}`,
                  },
                  {
                    key: 'edit',
                    label: t('common:actions.edit'),
                    icon: <Pencil aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    onClick: () => setDialog({ kind: 'edit', country: row }),
                  },
                  {
                    key: 'visibility',
                    label: row.isActive ? t('common:actions.hide') : t('common:actions.show'),
                    icon: row.isActive ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    disabled: flags.isPending,
                    onClick: () => flags.mutate({ country: row, change: { isActive: !row.isActive } }),
                  },
                  {
                    key: 'featured',
                    label: row.isFeatured ? t('countries.unfeature') : t('countries.feature'),
                    icon: row.isFeatured ? <StarOff aria-hidden="true" className="size-5" /> : <Star aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    disabled: flags.isPending,
                    onClick: () => flags.mutate({ country: row, change: { isFeatured: !row.isFeatured } }),
                  },
                  {
                    key: 'delete',
                    label: t('common:actions.delete'),
                    icon: <Trash2 aria-hidden="true" className="size-5" />,
                    tone: 'danger',
                    // A country something points at cannot be deleted; hiding it is the way to take it off the site.
                    hidden: !canManage || usage(row) > 0,
                    onClick: () => setDialog({ kind: 'delete', country: row }),
                  },
                ]}
              />
            )}
          />
          {countries.data ? (
            <Pagination page={countries.data.page} totalPages={countries.data.totalPages} totalCount={countries.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <CountryFormDialog key={dialog.kind === 'edit' ? dialog.country.id : 'new'} countryId={dialog.kind === 'edit' ? dialog.country.id : null} onClose={() => setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.country.nameAr }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.country.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
