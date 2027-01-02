import { BadgeCheck, BadgeX, ExternalLink, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CountryLabel, useCountries, useCountryNames } from '@/modules/countries';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { PersonPhoto } from '../components/PersonCard';
import { PersonFormDialog } from '../components/PersonFormDialog';
import { useAdminPeople, useDeletePerson, usePersonPublication, useVerifyPerson } from '../hooks/usePeople';
import { isPersonType, PERSON_TYPES } from '../types/people.types';
import type { AdminPerson } from '../types/people.types';

const FILTER_KEYS = ['q', 'type', 'country', 'published', 'verified'] as const;

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; person: AdminPerson }
  | { kind: 'verify'; person: AdminPerson }
  | { kind: 'delete'; person: AdminPerson }
  | null;

function flag(value: string): boolean | undefined {
  return value === 'true' ? true : value === 'false' ? false : undefined;
}

/** The scholars, reciters, teachers, presenters and guests of the platform. */
export function AdminPeoplePage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.peopleManage);
  const canVerify = permissions.has(PERMISSIONS.peopleVerify);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);
  const countries = useCountries();
  const names = useCountryNames();
  const country = /^[A-Za-z]{2}$/.test(filters.country) ? filters.country.toUpperCase() : '';
  const people = useAdminPeople({
    search: filters.q || undefined,
    type: isPersonType(filters.type) ? filters.type : undefined,
    country: country || undefined,
    isPublished: flag(filters.published),
    isVerified: flag(filters.verified),
    page,
    pageSize: 20,
  });
  const verify = useVerifyPerson();
  const publication = usePersonPublication();
  const remove = useDeletePerson();

  const countryOptions = (countries.data ?? [])
    .filter((entry) => entry.peopleCount > 0 || entry.code === country)
    .map((entry) => ({ value: entry.code, label: names.label(entry) }))
    .sort((left, right) => left.label.localeCompare(right.label, i18n.language, { sensitivity: 'base' }));

  const columns: Column<AdminPerson>[] = [
    {
      key: 'name',
      header: t('common:fields.name'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-3">
          <PersonPhoto photoUrl={row.photoUrl} type={row.type} className="w-11" sizes="44px" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <LocalizedName name={row.name} original={row.nameAr} />
            {row.specializationAr ? (
              <span dir="auto" className="line-clamp-1 text-sm text-ink-muted">
                {row.specializationAr}
              </span>
            ) : null}
          </span>
        </span>
      ),
    },
    { key: 'type', header: t('people.kind'), cell: (row) => t(`common:enums.personType.${row.type}`) },
    {
      key: 'country',
      header: t('common:fields.country'),
      cell: (row) => (row.countryCode ? <CountryLabel code={row.countryCode} flagClassName="w-5" /> : <span className="text-ink-muted">{t('common:fields.noCountry')}</span>),
    },
    {
      key: 'state',
      header: t('common:fields.status'),
      cell: (row) => (
        <span className="flex flex-wrap gap-1.5">
          <Badge tone={row.isPublished ? 'green' : 'neutral'}>{row.isPublished ? t('people.published') : t('people.unpublished')}</Badge>
          {row.isVerified ? (
            <Badge tone="gold" icon={<BadgeCheck aria-hidden="true" className="size-4" />}>
              {t('common:badges.verified')}
            </Badge>
          ) : null}
          {row.isFeatured ? <Badge tone="amber">{t('common:fields.featured')}</Badge> : null}
        </span>
      ),
    },
    { key: 'content', header: t('people.contentCount'), cell: (row) => format.number(row.contentCount) },
    { key: 'followers', header: t('people.followerCount'), cell: (row) => format.number(row.followerCount) },
    {
      key: 'translations',
      header: t('common:translations.column'),
      cell: (row) => <TranslationBadges codes={row.translationLanguages} source="ar" max={4} />,
    },
  ];

  return (
    <AdminPage
      title={t('nav.people')}
      description={t('people.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('people.add')}
          </Button>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('people.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('people.kind')}
          value={isPersonType(filters.type) ? filters.type : ''}
          onValueChange={(value) => setFilter('type', value)}
          allLabel={t('common:fields.all')}
          options={PERSON_TYPES.map((value) => ({ value, label: t(`common:enums.personType.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.country')}
          value={country}
          onValueChange={(value) => setFilter('country', value)}
          allLabel={t('common:fields.all')}
          options={countryOptions}
        />
        <FilterSelect
          label={t('common:fields.visibility')}
          value={filters.published}
          onValueChange={(value) => setFilter('published', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'true', label: t('people.published') },
            { value: 'false', label: t('people.unpublished') },
          ]}
        />
        <FilterSelect
          label={t('people.verification')}
          value={filters.verified}
          onValueChange={(value) => setFilter('verified', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'true', label: t('common:badges.verified') },
            { value: 'false', label: t('people.notVerified') },
          ]}
        />
      </AdminToolbar>

      <FormNotice tone="info">{canVerify ? t('people.verifyHint') : t('people.verifyRestricted')}</FormNotice>

      {people.isError ? (
        <ErrorState error={people.error} onRetry={() => void people.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.people')}
            columns={columns}
            rows={people.data?.items}
            rowKey={(row) => row.id}
            loading={people.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('common:state.empty')}
            actions={(row) => (
              <RowActions
                actions={[
                  {
                    key: 'open',
                    label: t('people.openProfile'),
                    icon: <ExternalLink aria-hidden="true" className="size-5" />,
                    hidden: !row.isPublished,
                    to: `/scholars/${row.slug}`,
                  },
                  {
                    key: 'edit',
                    label: t('common:actions.edit'),
                    icon: <Pencil aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    onClick: () => setDialog({ kind: 'edit', person: row }),
                  },
                  {
                    key: 'verify',
                    label: row.isVerified ? t('people.unverify') : t('people.verify'),
                    icon: row.isVerified ? <BadgeX aria-hidden="true" className="size-5" /> : <BadgeCheck aria-hidden="true" className="size-5" />,
                    hidden: !canVerify,
                    disabled: verify.isPending,
                    onClick: () => setDialog({ kind: 'verify', person: row }),
                  },
                  {
                    key: 'publication',
                    label: row.isPublished ? t('common:actions.hide') : t('common:actions.show'),
                    icon: row.isPublished ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    disabled: publication.isPending,
                    onClick: () => publication.mutate({ person: row, isPublished: !row.isPublished }),
                  },
                  {
                    key: 'delete',
                    label: t('common:actions.delete'),
                    icon: <Trash2 aria-hidden="true" className="size-5" />,
                    tone: 'danger',
                    hidden: !canManage,
                    onClick: () => setDialog({ kind: 'delete', person: row }),
                  },
                ]}
              />
            )}
          />
          {people.data ? <Pagination page={people.data.page} totalPages={people.data.totalPages} totalCount={people.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <PersonFormDialog key={dialog.kind === 'edit' ? dialog.person.id : 'new'} personId={dialog.kind === 'edit' ? dialog.person.id : null} onClose={() => setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'verify'}
        title={t('common:confirm.actionTitle')}
        tone={dialog?.kind === 'verify' && dialog.person.isVerified ? 'danger' : 'primary'}
        body={dialog?.kind === 'verify' ? t(dialog.person.isVerified ? 'people.unverifyConfirm' : 'people.verifyConfirm', { name: dialog.person.name }) : ''}
        confirmLabel={dialog?.kind === 'verify' && dialog.person.isVerified ? t('people.unverify') : t('people.verify')}
        loading={verify.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'verify') {
            verify.mutate({ id: dialog.person.id, verified: !dialog.person.isVerified }, { onSettled: () => setDialog(null) });
          }
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.person.name }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.person.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
