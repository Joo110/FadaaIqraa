import { ExternalLink, FileText, Pencil, ScanEye, ShieldCheck, ShieldOff, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CountryFlag, CountryLabel, useCountries, useCountryNames } from '@/modules/countries';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState, FilterSelect, LinkButton, Pagination, SearchInput, Tabs } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import type { TabItem } from '@/shared/ui/Tabs';

import { ApplicationDialog, APPLICATION_TONES } from '../components/ApplicationDialog';
import { RepresentativePhoto } from '../components/RepresentativeCard';
import { RepresentativeFormDialog } from '../components/RepresentativeFormDialog';
import { useAdminApplications, useAdminRepresentatives, useDeleteRepresentative, useSuspendRepresentative } from '../hooks/useRepresentatives';
import { APPLICATION_STATUSES, isApplicationStatus } from '../types/representative.types';
import type { AdminApplication, AdminRepresentative } from '../types/representative.types';

const FILTER_KEYS = ['q', 'status', 'country'] as const;

type TabId = 'applications' | 'representatives';

type DialogState =
  | { kind: 'application'; application: AdminApplication }
  | { kind: 'appoint' }
  | { kind: 'edit'; representative: AdminRepresentative }
  | { kind: 'suspend'; representative: AdminRepresentative }
  | { kind: 'delete'; representative: AdminRepresentative }
  | null;

/** Every country as a choice of a filter, by name in the language of the interface. */
function useCountryOptions() {
  const { i18n } = useTranslation();
  const countries = useCountries();
  const names = useCountryNames();

  return (countries.data ?? [])
    .map((entry) => ({ value: entry.code, label: names.label(entry) }))
    .sort((left, right) => left.label.localeCompare(right.label, i18n.language, { sensitivity: 'base' }));
}

function ApplicationsPanel({ canManage, onOpen }: { canManage: boolean; onOpen: (application: AdminApplication) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const country = /^[A-Za-z]{2}$/.test(filters.country) ? filters.country.toUpperCase() : '';
  const countryOptions = useCountryOptions();
  const applications = useAdminApplications({
    search: filters.q || undefined,
    status: isApplicationStatus(filters.status) ? filters.status : undefined,
    country: country || undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminApplication>[] = [
    {
      key: 'name',
      header: t('representatives.applicant'),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-bold text-primary">
            <bdi>{row.fullName}</bdi>
          </span>
          <span className="text-sm text-ink-muted">
            <bdi dir="ltr">{row.userEmail}</bdi>
          </span>
        </span>
      ),
    },
    {
      key: 'country',
      header: t('common:fields.country'),
      cell: (row) => (
        <span className="flex flex-col gap-0.5">
          <CountryLabel code={row.countryCode} flagClassName="w-5" />
          {row.city ? (
            <span className="text-sm text-ink-muted">
              <bdi>{row.city}</bdi>
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={APPLICATION_TONES[row.status]}>{t(`representatives.applicationStatus.${row.status}`)}</Badge>,
    },
    { key: 'submitted', header: t('representatives.submittedOn'), cell: (row) => format.date(row.submittedAt) },
  ];

  return (
    <>
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('representatives.searchApplications')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.status')}
          value={isApplicationStatus(filters.status) ? filters.status : ''}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={APPLICATION_STATUSES.map((value) => ({ value, label: t(`representatives.applicationStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.country')}
          value={country}
          onValueChange={(value) => setFilter('country', value)}
          allLabel={t('common:fields.all')}
          options={countryOptions}
        />
      </AdminToolbar>

      {applications.isError ? (
        <ErrorState error={applications.error} onRetry={() => void applications.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('representatives.tabs.applications')}
            columns={columns}
            rows={applications.data?.items}
            rowKey={(row) => row.id}
            loading={applications.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('representatives.noApplications')}
            actions={(row) => (
              <RowActions
                actions={[
                  {
                    key: 'view',
                    label: canManage && (row.status === 'Pending' || row.status === 'UnderReview') ? t('representatives.reviewApplication') : t('common:actions.view'),
                    icon: <ScanEye aria-hidden="true" className="size-5" />,
                    onClick: () => onOpen(row),
                  },
                ]}
              />
            )}
          />
          {applications.data ? (
            <Pagination page={applications.data.page} totalPages={applications.data.totalPages} totalCount={applications.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}
    </>
  );
}

function RepresentativesPanel({ canManage, onDialog }: { canManage: boolean; onDialog: (dialog: DialogState) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const country = /^[A-Za-z]{2}$/.test(filters.country) ? filters.country.toUpperCase() : '';
  const countryOptions = useCountryOptions();
  const status = filters.status === 'Active' || filters.status === 'Suspended' ? filters.status : undefined;
  const representatives = useAdminRepresentatives({ search: filters.q || undefined, status, country: country || undefined, page, pageSize: 20 });

  const columns: Column<AdminRepresentative>[] = [
    {
      key: 'name',
      header: t('representatives.representative'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-3">
          <RepresentativePhoto photoUrl={row.photoUrl} className="w-11" sizes="44px" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-1.5 font-bold text-primary">
              <bdi>{row.displayName}</bdi>
              {row.isVerified ? <VerifiedMark label={t('common:badges.verified')} className="size-4" /> : null}
            </span>
            <span className="text-sm text-ink-muted">
              <bdi dir="ltr">{row.userEmail}</bdi>
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'countries',
      header: t('representatives.form.countries'),
      cell: (row) => (
        <span className="flex flex-col gap-1">
          <CountryLabel code={row.countryCode} flagClassName="w-5" />
          {row.countryCodes.length > 1 ? (
            <span className="flex flex-wrap items-center gap-1" title={t('representatives.alsoCovers')}>
              {row.countryCodes.slice(1, 9).map((code) => (
                <CountryFlag key={code} code={code} className="w-5" />
              ))}
              {row.countryCodes.length > 9 ? <span className="text-sm text-ink-muted">+{format.number(row.countryCodes.length - 9)}</span> : null}
              <span className="sr-only">{t('representatives.countryCount', { formatted: format.number(row.countryCodes.length) })}</span>
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={row.status === 'Active' ? 'green' : 'red'}>{t(`representatives.status.${row.status}`)}</Badge>,
    },
    {
      key: 'submissions',
      header: t('representatives.submissions'),
      cell: (row) => (
        <span className="text-sm">
          {t('representatives.pendingCount', { formatted: format.number(row.pendingCount) })}
          <span aria-hidden="true"> · </span>
          {t('representatives.publishedCount', { formatted: format.number(row.publishedCount) })}
        </span>
      ),
    },
  ];

  return (
    <>
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('representatives.searchRepresentatives')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.status')}
          value={status ?? ''}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'Active', label: t('representatives.status.Active') },
            { value: 'Suspended', label: t('representatives.status.Suspended') },
          ]}
        />
        <FilterSelect
          label={t('common:fields.country')}
          value={country}
          onValueChange={(value) => setFilter('country', value)}
          allLabel={t('common:fields.all')}
          options={countryOptions}
        />
      </AdminToolbar>

      {representatives.isError ? (
        <ErrorState error={representatives.error} onRetry={() => void representatives.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('representatives.tabs.representatives')}
            columns={columns}
            rows={representatives.data?.items}
            rowKey={(row) => row.id}
            loading={representatives.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('representatives.noRepresentatives')}
            actions={(row) => (
              <RowActions
                actions={[
                  {
                    key: 'open',
                    label: t('representatives.openProfile'),
                    icon: <ExternalLink aria-hidden="true" className="size-5" />,
                    hidden: row.status !== 'Active',
                    to: `/representatives/${row.slug}`,
                  },
                  {
                    key: 'content',
                    label: t('representatives.openSubmissions'),
                    icon: <FileText aria-hidden="true" className="size-5" />,
                    hidden: row.submissionCount === 0,
                    to: `/admin/content?representative=${row.id}`,
                  },
                  {
                    key: 'edit',
                    label: t('common:actions.edit'),
                    icon: <Pencil aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    onClick: () => onDialog({ kind: 'edit', representative: row }),
                  },
                  {
                    key: 'suspend',
                    label: row.status === 'Active' ? t('representatives.suspend') : t('representatives.reinstate'),
                    icon: row.status === 'Active' ? <ShieldOff aria-hidden="true" className="size-5" /> : <ShieldCheck aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    onClick: () => onDialog({ kind: 'suspend', representative: row }),
                  },
                  {
                    key: 'delete',
                    label: t('representatives.remove'),
                    icon: <Trash2 aria-hidden="true" className="size-5" />,
                    tone: 'danger',
                    hidden: !canManage,
                    onClick: () => onDialog({ kind: 'delete', representative: row }),
                  },
                ]}
              />
            )}
          />
          {representatives.data ? (
            <Pagination page={representatives.data.page} totalPages={representatives.data.totalPages} totalCount={representatives.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}
    </>
  );
}

/** Applications to represent the platform, and the representatives themselves. */
export function AdminRepresentativesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.representativesManage);
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<DialogState>(null);
  const suspend = useSuspendRepresentative();
  const remove = useDeleteRepresentative();
  const tab: TabId = params.get('tab') === 'representatives' ? 'representatives' : 'applications';
  const tabs: TabItem<TabId>[] = [
    { id: 'applications', label: t('representatives.tabs.applications') },
    { id: 'representatives', label: t('representatives.tabs.representatives') },
  ];

  return (
    <AdminPage
      title={t('nav.representatives')}
      description={t('representatives.subtitle')}
      actions={
        <>
          {permissions.has(PERMISSIONS.contentView) ? (
            <LinkButton to="/admin/content?submitted=true&status=InReview" variant="outline" icon={<FileText aria-hidden="true" className="size-5" />}>
              {t('representatives.reviewQueue')}
            </LinkButton>
          ) : null}
          {canManage ? (
            <Button variant="primary" icon={<UserPlus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'appoint' })}>
              {t('representatives.appoint')}
            </Button>
          ) : null}
        </>
      }
    >
      {/* The filters of one list mean nothing to the other, so changing the list starts from a clean address. */}
      <Tabs label={t('nav.representatives')} tabs={tabs} value={tab} onChange={(id) => setParams(id === 'applications' ? {} : { tab: id }, { replace: true })} />

      {tab === 'applications' ? (
        <ApplicationsPanel canManage={canManage} onOpen={(application) => setDialog({ kind: 'application', application })} />
      ) : (
        <RepresentativesPanel canManage={canManage} onDialog={setDialog} />
      )}

      {dialog?.kind === 'application' ? (
        <ApplicationDialog key={dialog.application.id} application={dialog.application} canManage={canManage} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'appoint' || dialog?.kind === 'edit' ? (
        <RepresentativeFormDialog
          key={dialog.kind === 'edit' ? dialog.representative.id : 'new'}
          representative={dialog.kind === 'edit' ? dialog.representative : null}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'suspend'}
        title={t('common:confirm.actionTitle')}
        tone={dialog?.kind === 'suspend' && dialog.representative.status === 'Active' ? 'danger' : 'primary'}
        body={
          dialog?.kind === 'suspend'
            ? t(dialog.representative.status === 'Active' ? 'representatives.suspendConfirm' : 'representatives.reinstateConfirm', { name: dialog.representative.displayName })
            : ''
        }
        confirmLabel={dialog?.kind === 'suspend' && dialog.representative.status !== 'Active' ? t('representatives.reinstate') : t('representatives.suspend')}
        loading={suspend.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'suspend') {
            suspend.mutate({ id: dialog.representative.id, suspended: dialog.representative.status === 'Active' }, { onSettled: () => setDialog(null) });
          }
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.actionTitle')}
        body={dialog?.kind === 'delete' ? t('representatives.removeConfirm', { name: dialog.representative.displayName }) : ''}
        confirmLabel={t('representatives.remove')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.representative.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
