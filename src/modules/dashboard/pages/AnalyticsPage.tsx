import { Clapperboard, Clock, Eye, Radio, RefreshCw, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { findContentLanguage, findLanguage } from '@/i18n/languages';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useRegionName } from '@/modules/countries';
import { AdminCard, AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { QueryState } from '@/shared/components/QueryState';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, DataTable, Skeleton, TextField } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';

import { DayChart } from '../components/DayChart';
import { MeterList, StatCard } from '../components/StatCard';
import { useAnalytics } from '../hooks/useDashboard';
import type { Analytics, AnalyticsQuery, PlaceActivity, TopContent, TopStation } from '../types/analytics.types';

const PRESETS = [
  { days: 7, label: 'analytics.period.week' },
  { days: 30, label: 'analytics.period.month' },
  { days: 90, label: 'analytics.period.quarter' },
  { days: 365, label: 'analytics.period.year' },
] as const;

const DEFAULT_DAYS = 30;
const MAX_DAYS = 366;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The day the API calls today: it counts in UTC, whatever the time zone of the person reading the report. */
function utcDay(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

function dayNumber(day: string): number {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

interface Period {
  query: AnalyticsQuery;
  /** The preset in use, or `null` for days typed by hand. */
  days: number | null;
  from: string;
  to: string;
}

/** `?days=90` is one of the presets; `?from=…&to=…` are days typed by hand. Anything unreadable shows the last 30 days. */
function readPeriod(params: URLSearchParams): Period {
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  if (DAY_PATTERN.test(from) && DAY_PATTERN.test(to) && !Number.isNaN(dayNumber(from)) && !Number.isNaN(dayNumber(to))) {
    return { query: { from, to }, days: null, from, to };
  }

  const asked = Number(params.get('days'));
  const days = PRESETS.some((preset) => preset.days === asked) ? asked : DEFAULT_DAYS;
  const today = utcDay();
  const first = utcDay(1 - days);

  return { query: days === DEFAULT_DAYS ? {} : { from: first, to: today }, days, from: first, to: today };
}

/** Hours once there is an hour, minutes before that: a report is read at a glance, not to the second. */
function useSpan(): (seconds: number) => string {
  const { i18n } = useTranslation();
  const locale = findLanguage(i18n.language).locale;

  return useMemo(() => {
    const unit = (name: 'hour' | 'minute' | 'second', digits: number) => {
      try {
        return new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'long', maximumFractionDigits: digits });
      } catch {
        return new Intl.NumberFormat(locale, { maximumFractionDigits: digits });
      }
    };

    const hours = unit('hour', 1);
    const minutes = unit('minute', 0);
    const secondsFormat = unit('second', 0);

    return (seconds: number) => (seconds >= 3600 ? hours.format(seconds / 3600) : seconds >= 60 ? minutes.format(Math.round(seconds / 60)) : secondsFormat.format(seconds));
  }, [locale]);
}

/** A figure that is a text (a duration), with the sentence that says how it was counted. */
function FigureCard({ title, value, icon, hint }: { title: string; value: string; icon: ReactNode; hint: string }) {
  return (
    <div className="flex h-full flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-ink-muted">{title}</h3>
          <p className="text-3xl font-bold leading-tight text-primary">{value}</p>
        </div>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-gold">{icon}</span>
      </div>
      <p className="border-t border-line pt-3 text-sm leading-6 text-ink-muted">{hint}</p>
    </div>
  );
}

function PeriodBar({ period }: { period: Period }) {
  const { t } = useTranslation('admin');
  const [, setParams] = useSearchParams();
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const [problem, setProblem] = useState<'reversed' | 'tooLong' | null>(null);
  const [shown, setShown] = useState(`${period.from}|${period.to}`);

  // The fields follow the period on screen: choosing a preset fills in its two days.
  if (shown !== `${period.from}|${period.to}`) {
    setShown(`${period.from}|${period.to}`);
    setFrom(period.from);
    setTo(period.to);
    setProblem(null);
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();

    if (!DAY_PATTERN.test(from) || !DAY_PATTERN.test(to)) {
      return;
    }

    if (dayNumber(from) > dayNumber(to)) {
      setProblem('reversed');
      return;
    }

    if (dayNumber(to) - dayNumber(from) + 1 > MAX_DAYS) {
      setProblem('tooLong');
      return;
    }

    setProblem(null);
    setParams({ from, to });
  };

  return (
    <AdminToolbar className="lg:justify-between">
      <div role="group" aria-label={t('analytics.period.label')} className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.days}
            type="button"
            aria-pressed={period.days === preset.days}
            onClick={() => setParams(preset.days === DEFAULT_DAYS ? {} : { days: String(preset.days) })}
            className={cn(
              'min-h-11 rounded-full border px-4 text-base font-semibold transition-colors',
              period.days === preset.days ? 'border-primary bg-primary text-white dark:bg-primary-soft' : 'border-line bg-surface text-ink hover:border-primary/50',
            )}
          >
            {t(preset.label)}
          </button>
        ))}
      </div>
      <form onSubmit={submit} noValidate aria-label={t('analytics.period.custom')} className="flex flex-wrap items-end gap-3">
        <TextField type="date" label={t('analytics.period.from')} value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} containerClassName="w-44" />
        <TextField
          type="date"
          label={t('analytics.period.to')}
          value={to}
          min={from || undefined}
          onChange={(event) => setTo(event.target.value)}
          error={problem ? t(`analytics.period.${problem}`) : undefined}
          containerClassName="w-44"
        />
        <Button type="submit" variant="outline">
          {t('analytics.period.apply')}
        </Button>
      </form>
    </AdminToolbar>
  );
}

function PlacesTable({ caption, nameHeader, rows, nameOf, emptyTitle }: { caption: string; nameHeader: string; rows: PlaceActivity[]; nameOf: (code: string) => string; emptyTitle: string }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();

  const columns: Column<PlaceActivity>[] = [
    { key: 'name', header: nameHeader, primary: true, cell: (row) => <span className="font-bold text-primary">{nameOf(row.code)}</span> },
    { key: 'views', header: t('analytics.columns.views'), cell: (row) => format.number(row.views) },
    { key: 'items', header: t('analytics.columns.items'), cell: (row) => format.number(row.items) },
    { key: 'members', header: t('analytics.columns.members'), cell: (row) => format.number(row.members) },
  ];

  return <DataTable caption={caption} columns={columns} rows={rows} rowKey={(row) => row.code} emptyTitle={emptyTitle} />;
}

function Report({ data }: { data: Analytics }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const span = useSpan();
  const permissions = usePermissions();
  const regionName = useRegionName();
  const canSeeContent = permissions.has(PERMISSIONS.contentView);
  const { totals, media, applications } = data;

  const contentColumns: Column<TopContent>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) =>
        canSeeContent ? (
          <Link to={`/admin/content/${row.id}`} dir="auto" className="font-bold text-primary hover:underline">
            {row.title}
          </Link>
        ) : (
          <span className="font-bold text-primary">
            <bdi>{row.title}</bdi>
          </span>
        ),
    },
    { key: 'type', header: t('common:fields.type'), cell: (row) => t(`common:enums.contentType.${row.type}`) },
    { key: 'station', header: t('common:fields.station'), cell: (row) => <span dir="auto">{row.stationName}</span> },
    { key: 'views', header: t('analytics.columns.views'), cell: (row) => format.number(row.views) },
    { key: 'watch', header: t('analytics.columns.watchTime'), cell: (row) => (row.watchSeconds > 0 ? span(row.watchSeconds) : '—') },
  ];

  const stationColumns: Column<TopStation>[] = [
    {
      key: 'name',
      header: t('common:fields.station'),
      primary: true,
      cell: (row) => (
        <Link to={`/stations/${row.slug}`} dir="auto" className="font-bold text-primary hover:underline">
          {row.name}
        </Link>
      ),
    },
    { key: 'followers', header: t('analytics.columns.followers'), cell: (row) => format.number(row.followers) },
    { key: 'views', header: t('analytics.columns.views'), cell: (row) => format.number(row.views) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <p className="text-base font-medium text-ink-muted">
        {t('analytics.period.shown', { from: format.date(`${data.from}T12:00:00Z`), to: format.date(`${data.to}T12:00:00Z`) })}
      </p>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard
          title={t('analytics.members.title')}
          value={totals.members}
          icon={<Users aria-hidden="true" className="size-6" />}
          to={permissions.has(PERMISSIONS.usersView) ? '/admin/users' : undefined}
          details={[
            { label: t('analytics.members.active'), value: totals.activeMembers },
            { label: t('analytics.members.new'), value: totals.newMembers },
          ]}
        />
        <StatCard
          title={t('analytics.views.title')}
          value={totals.viewsInPeriod}
          icon={<Eye aria-hidden="true" className="size-6" />}
          details={[{ label: t('analytics.views.allTime'), value: totals.views }]}
        />
        <FigureCard title={t('analytics.watch.title')} value={span(totals.watchSeconds)} icon={<Clock aria-hidden="true" className="size-6" />} hint={t('analytics.watch.hint')} />
        <StatCard
          title={t('analytics.library.title')}
          value={totals.videos}
          icon={<Clapperboard aria-hidden="true" className="size-6" />}
          to={canSeeContent ? '/admin/content' : undefined}
          details={[
            { label: t('analytics.library.documentaries'), value: totals.documentaries },
            { label: t('analytics.library.series'), value: totals.series },
            { label: t('analytics.library.channels'), value: totals.channels },
            { label: t('analytics.library.podcasts'), value: totals.podcasts },
          ]}
        />
        <StatCard
          title={t('analytics.live.title')}
          value={totals.liveViewers}
          icon={<Radio aria-hidden="true" className="size-6" />}
          to={permissions.has(PERMISSIONS.liveView) ? '/admin/live' : undefined}
          details={[{ label: t('analytics.live.onAir'), value: totals.liveNow }]}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <AdminCard>
          <DayChart title={t('analytics.charts.views')} days={data.viewsByDay} />
        </AdminCard>
        <AdminCard>
          <DayChart title={t('analytics.charts.registrations')} days={data.registrationsByDay} />
        </AdminCard>
      </div>

      <AdminCard title={t('analytics.top.content')}>
        <DataTable caption={t('analytics.top.content')} columns={contentColumns} rows={data.topContent} rowKey={(row) => row.id} emptyTitle={t('analytics.top.contentEmpty')} />
      </AdminCard>

      <div className="grid gap-5 xl:grid-cols-2">
        <AdminCard title={t('analytics.top.channels')}>
          <DataTable caption={t('analytics.top.channels')} columns={stationColumns} rows={data.topStations} rowKey={(row) => row.id} emptyTitle={t('analytics.top.channelsEmpty')} />
        </AdminCard>
        <AdminCard title={t('analytics.countries.title')}>
          <p className="-mt-2 text-sm text-ink-muted">{t('analytics.countries.hint')}</p>
          <PlacesTable
            caption={t('analytics.countries.title')}
            nameHeader={t('analytics.columns.country')}
            rows={data.countries}
            nameOf={(code) => regionName(code) ?? code}
            emptyTitle={t('analytics.countries.empty')}
          />
        </AdminCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <AdminCard title={t('analytics.languages.title')} className="xl:col-span-1">
          <p className="-mt-2 text-sm text-ink-muted">{t('analytics.languages.hint')}</p>
          <PlacesTable
            caption={t('analytics.languages.title')}
            nameHeader={t('analytics.columns.language')}
            rows={data.languages}
            nameOf={(code) => findContentLanguage(code)?.nativeName ?? code}
            emptyTitle={t('analytics.languages.empty')}
          />
        </AdminCard>
        <AdminCard title={t('analytics.media.title')}>
          <MeterList
            emptyLabel={t('analytics.media.empty')}
            rows={[
              { key: 'ready', label: t('analytics.media.ready'), value: media.ready },
              { key: 'processing', label: t('analytics.media.processing'), value: media.processing },
              { key: 'failed', label: t('analytics.media.failed'), value: media.failed },
              { key: 'openUploads', label: t('analytics.media.openUploads'), value: media.openUploads },
              { key: 'waitingJobs', label: t('analytics.media.waitingJobs'), value: media.waitingJobs },
              { key: 'failedJobs', label: t('analytics.media.failedJobs'), value: media.failedJobs },
            ]}
          />
        </AdminCard>
        <AdminCard title={t('analytics.applications.title')}>
          <MeterList
            emptyLabel={t('analytics.applications.empty')}
            rows={[
              { key: 'new', label: t('analytics.applications.new'), value: applications.newInPeriod },
              { key: 'Pending', label: t('representatives.applicationStatus.Pending'), value: applications.pending },
              { key: 'UnderReview', label: t('representatives.applicationStatus.UnderReview'), value: applications.underReview },
              { key: 'Approved', label: t('representatives.applicationStatus.Approved'), value: applications.approved },
              { key: 'Rejected', label: t('representatives.applicationStatus.Rejected'), value: applications.rejected },
              { key: 'Suspended', label: t('representatives.applicationStatus.Suspended'), value: applications.suspended },
            ]}
          />
        </AdminCard>
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const [params] = useSearchParams();
  const period = useMemo(() => readPeriod(params), [params]);
  const analytics = useAnalytics(period.query);

  return (
    <AdminPage
      title={t('nav.analytics')}
      description={t('analytics.subtitle')}
      actions={
        <>
          {analytics.data ? <span className="text-sm font-medium text-ink-muted">{t('dashboard.generatedAt', { time: format.dateTime(analytics.data.generatedAt) })}</span> : null}
          <Button variant="outline" loading={analytics.isRefetching} icon={<RefreshCw aria-hidden="true" className="size-4" />} onClick={() => void analytics.refetch()}>
            {t('dashboard.refresh')}
          </Button>
        </>
      }
    >
      <PeriodBar period={period} />
      <QueryState
        query={analytics}
        skeleton={
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-44" />
            ))}
          </div>
        }
      >
        {(data) => <Report data={data} />}
      </QueryState>
    </AdminPage>
  );
}
