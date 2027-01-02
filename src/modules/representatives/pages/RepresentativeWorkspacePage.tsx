import { ExternalLink, FilePlus2, Pencil, Send, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CountryLabel } from '@/modules/countries';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, LinkButton, PageLoader, Pagination, Tabs } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import type { TabItem } from '@/shared/ui/Tabs';

import { RepresentativeBadge } from '../components/RepresentativeCard';
import { SubmissionFormDialog } from '../components/SubmissionFormDialog';
import { syncSessionWithRepresentative, useDeleteSubmission, useMyRepresentative, useSubmissionAction, useSubmissions } from '../hooks/useRepresentatives';
import type { MyRepresentative, Submission, SubmissionStatus } from '../types/representative.types';

const FILTER_KEYS = ['status'] as const;
const STATUSES = ['Draft', 'InReview', 'Approved', 'Published', 'Archived'] as const satisfies readonly SubmissionStatus[];
const STATUS_TONES: Record<SubmissionStatus, BadgeTone> = {
  Draft: 'neutral',
  InReview: 'amber',
  Approved: 'gold',
  Published: 'green',
  Archived: 'red',
};

type TabId = 'all' | SubmissionStatus;
type DialogState = { kind: 'new' } | { kind: 'edit'; submission: Submission } | { kind: 'delete'; submission: Submission } | null;

function isStatus(value: string): value is SubmissionStatus {
  return (STATUSES as readonly string[]).includes(value);
}

function Workspace({ representative }: { representative: MyRepresentative }) {
  const { t } = useTranslation(['directory', 'common']);
  const format = useFormatters();
  const { filters, page, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);
  const status = isStatus(filters.status) ? filters.status : undefined;
  const submissions = useSubmissions({ status, page, pageSize: 12 });
  const act = useSubmissionAction();
  const remove = useDeleteSubmission();
  const suspended = representative.status === 'Suspended';
  const tabs: TabItem<TabId>[] = [
    { id: 'all', label: t('common:fields.all') },
    ...STATUSES.map<TabItem<TabId>>((value) => ({
      id: value,
      label: t(`representatives.workspace.status.${value}`),
    })),
  ];
  const counts = [
    {
      label: t('representatives.workspace.counts.drafts'),
      value: representative.draftCount,
    },
    {
      label: t('representatives.workspace.counts.inReview'),
      value: representative.inReviewCount,
    },
    {
      label: t('representatives.workspace.counts.published'),
      value: representative.publishedCount,
    },
  ];

  return (
    <div className="container-page flex max-w-5xl flex-col gap-8 py-10 sm:py-14">
      {suspended ? <FormNotice>{t('representatives.workspace.suspended')}</FormNotice> : null}

      <section className="grid gap-5 rounded-3xl border border-line bg-surface p-6 shadow-card sm:grid-cols-[1fr_auto] sm:p-8">
        <div className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-ink-muted">{t('representatives.workspace.countries')}</h2>
          <ul className="flex flex-wrap gap-2">
            {representative.countryCodes.map((code) => (
              <li key={code}>
                <CountryLabel
                  code={code}
                  linked
                  flagClassName="w-5"
                  className="rounded-full border border-line bg-mist/60 px-3 py-1 text-base font-semibold text-ink hover:border-primary hover:no-underline"
                />
              </li>
            ))}
          </ul>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3 sm:justify-end">
          {counts.map((entry) => (
            <div key={entry.label} className="flex flex-col">
              <dt className="text-sm font-semibold text-ink-muted">{entry.label}</dt>
              <dd className="text-2xl font-bold text-primary">{format.number(entry.value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* A suspended representative holds no right to the submissions, so the list is not asked for at all. */}
      {suspended ? null : (
        <section className="flex flex-col gap-5" aria-busy={submissions.isFetching}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-primary">{t('representatives.workspace.listLabel')}</h2>
            <Button variant="primary" icon={<FilePlus2 aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'new' })}>
              {t('representatives.workspace.new')}
            </Button>
          </div>
          <Tabs label={t('common:fields.status')} tabs={tabs} value={status ?? 'all'} onChange={(id) => setFilter('status', id === 'all' ? '' : id)} />

          {submissions.isError ? (
            <ErrorState error={submissions.error} onRetry={() => void submissions.refetch()} />
          ) : submissions.isPending ? (
            <PageLoader />
          ) : submissions.data.items.length === 0 ? (
            <EmptyState
              title={status ? t('common:state.emptyFiltered') : t('representatives.workspace.empty')}
              description={status ? undefined : t('representatives.workspace.emptyHint')}
            />
          ) : (
            <>
              <ul className="flex flex-col gap-4">
                {submissions.data.items.map((submission) => (
                  <li key={submission.id}>
                    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-card">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={STATUS_TONES[submission.status]}>{t(`representatives.workspace.status.${submission.status}`)}</Badge>
                        <Badge tone="neutral">{t(`common:enums.contentType.${submission.type}`)}</Badge>
                        {submission.countryCode ? <CountryLabel code={submission.countryCode} flagClassName="w-5" className="text-sm font-semibold text-ink-muted" /> : null}
                      </div>
                      <h3 dir="auto" className="text-xl font-bold leading-8 text-primary">
                        {submission.title}
                      </h3>
                      {submission.summary ? (
                        <p dir="auto" className="line-clamp-2 text-base text-ink-muted">
                          {submission.summary}
                        </p>
                      ) : null}
                      <p className="text-sm text-ink-muted">
                        <bdi>{submission.stationName}</bdi>
                        <span aria-hidden="true"> · </span>
                        {format.date(submission.updatedAt ?? submission.createdAt)}
                      </p>
                      {submission.status === 'InReview' ? <p className="text-sm text-ink-muted">{t('representatives.workspace.lockedHint')}</p> : null}
                      {submission.status === 'Approved' ? <p className="text-sm text-ink-muted">{t('representatives.workspace.approvedHint')}</p> : null}
                      <div className="flex flex-wrap gap-2">
                        {submission.status === 'Draft' ? (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              icon={<Send aria-hidden="true" className="size-4" />}
                              disabled={act.isPending}
                              onClick={() =>
                                act.mutate({
                                  id: submission.id,
                                  action: 'submit',
                                })
                              }
                            >
                              {t('representatives.workspace.submit')}
                            </Button>
                            <Button variant="outline" size="sm" icon={<Pencil aria-hidden="true" className="size-4" />} onClick={() => setDialog({ kind: 'edit', submission })}>
                              {t('common:actions.edit')}
                            </Button>
                            <Button variant="ghost" size="sm" icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => setDialog({ kind: 'delete', submission })}>
                              {t('common:actions.delete')}
                            </Button>
                          </>
                        ) : null}
                        {submission.status === 'InReview' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={<Undo2 aria-hidden="true" className="size-4" />}
                            disabled={act.isPending}
                            onClick={() =>
                              act.mutate({
                                id: submission.id,
                                action: 'withdraw',
                              })
                            }
                          >
                            {t('representatives.workspace.withdraw')}
                          </Button>
                        ) : null}
                        {submission.status === 'Published' ? (
                          <LinkButton
                            to={`/content/${encodeURIComponent(submission.slug)}`}
                            variant="outline"
                            size="sm"
                            icon={<ExternalLink aria-hidden="true" className="size-4" />}
                          >
                            {t('representatives.workspace.view')}
                          </LinkButton>
                        ) : null}
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
              <Pagination page={submissions.data.page} totalPages={submissions.data.totalPages} totalCount={submissions.data.totalCount} onPageChange={setPage} />
            </>
          )}
        </section>
      )}

      {dialog?.kind === 'new' || dialog?.kind === 'edit' ? (
        <SubmissionFormDialog
          key={dialog.kind === 'edit' ? dialog.submission.id : 'new'}
          representative={representative}
          submission={dialog.kind === 'edit' ? dialog.submission : null}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={
          dialog?.kind === 'delete'
            ? t('representatives.workspace.deleteConfirm', {
                name: dialog.submission.title,
              })
            : ''
        }
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.submission.id, {
              onSettled: () => setDialog(null),
            });
          }
        }}
      />
    </div>
  );
}

/** The private page of a representative: the countries they cover and what they wrote for them. */
export function RepresentativeWorkspacePage() {
  const { t } = useTranslation(['directory', 'navigation', 'common']);
  const permissions = usePermissions();
  const mine = useMyRepresentative();
  const representative = mine.data?.representative ?? null;
  const holdsRight = permissions.has(PERMISSIONS.representativesSubmit);
  const shouldHoldRight = mine.data ? representative?.status === 'Active' : holdsRight;

  // An appointment or a suspension decided while this browser was signed in is not in its session yet.
  useEffect(() => {
    if (holdsRight !== shouldHoldRight) {
      syncSessionWithRepresentative();
    }
  }, [holdsRight, shouldHoldRight]);

  return (
    <>
      <Seo title={t('representatives.workspace.title')} noIndex />
      <PageHero
        title={t('representatives.workspace.title')}
        subtitle={t('representatives.workspace.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:account.profile'), to: '/account' }, { label: t('representatives.workspace.title') }]}
        eyebrow={representative ? <RepresentativeBadge tone="onDeep" /> : undefined}
        actions={
          representative ? (
            <LinkButton to={`/representatives/${representative.slug}`} variant="outlineLight">
              {t('representatives.workspace.publicProfile')}
            </LinkButton>
          ) : undefined
        }
      />
      <QueryState query={mine}>
        {(state) =>
          state.representative ? (
            <Workspace representative={state.representative} />
          ) : (
            <div className="container-page max-w-3xl py-12">
              <EmptyState
                title={t('representatives.workspace.notRepresentative')}
                action={
                  <LinkButton to="/representatives/apply" variant="primary">
                    {t('representatives.applyCta')}
                  </LinkButton>
                }
              />
            </div>
          )
        }
      </QueryState>
    </>
  );
}
