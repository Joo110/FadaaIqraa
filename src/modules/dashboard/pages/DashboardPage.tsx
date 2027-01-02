import { CircleHelp, Clapperboard, GraduationCap, RefreshCw, TvMinimal, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CONTENT_STATUSES } from '@/modules/content';
import { CONTENT_STATUS_TONES } from '@/modules/content/constants/workflow';
import type { ContentStatus } from '@/modules/content';
import { QUESTION_STATUSES } from '@/modules/questions/types/question.types';
import { AdminCard, AdminPage } from '@/shared/components/admin/AdminPage';
import { QueryState } from '@/shared/components/QueryState';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, DataTable, Skeleton } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { MeterList, StatCard } from '../components/StatCard';
import { useDashboardStatistics, useRecentContent } from '../hooks/useDashboard';
import type { DashboardStatistics, RecentContent } from '../types/dashboard.types';

const STATUS_COUNT_KEYS: Record<ContentStatus, 'draft' | 'inReview' | 'approved' | 'published' | 'archived'> = {
  Draft: 'draft',
  InReview: 'inReview',
  Approved: 'approved',
  Published: 'published',
  Archived: 'archived',
};

const QUESTION_COUNT_KEYS = {
  Pending: 'pending',
  UnderReview: 'underReview',
  Answered: 'answered',
  Published: 'published',
  Rejected: 'rejected',
} as const;

function StatisticsView({ data }: { data: DashboardStatistics }) {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const canSeeContent = permissions.has(PERMISSIONS.contentView);
  const canSeeQuestions = permissions.has(PERMISSIONS.questionsView);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title={t('dashboard.users.title')}
          value={data.users.total}
          icon={<Users aria-hidden="true" className="size-6" />}
          to={permissions.has(PERMISSIONS.usersView) ? '/admin/users' : undefined}
          details={[
            { label: t('dashboard.users.active'), value: data.users.active },
            { label: t('dashboard.users.new'), value: data.users.newLast30Days },
          ]}
        />
        <StatCard
          title={t('dashboard.stations.title')}
          value={data.stations.total}
          icon={<TvMinimal aria-hidden="true" className="size-6" />}
          to={permissions.has(PERMISSIONS.stationsView) ? '/admin/stations' : undefined}
          details={[
            { label: t('dashboard.stations.visible'), value: data.stations.visible },
            { label: t('dashboard.stations.live'), value: data.stations.live },
          ]}
        />
        <StatCard
          title={t('dashboard.content.title')}
          value={data.content.total}
          icon={<Clapperboard aria-hidden="true" className="size-6" />}
          to={canSeeContent ? '/admin/content' : undefined}
          details={[
            { label: t('common:enums.contentStatus.Published'), value: data.content.published },
            { label: t('dashboard.content.views'), value: data.content.totalViews },
          ]}
        />
        <StatCard
          title={t('dashboard.learning.courses')}
          value={data.learning.courses}
          icon={<GraduationCap aria-hidden="true" className="size-6" />}
          to={permissions.has(PERMISSIONS.coursesView) ? '/admin/courses' : undefined}
          details={[
            { label: t('dashboard.learning.publishedCourses'), value: data.learning.publishedCourses },
            { label: t('dashboard.learning.activeEnrollments'), value: data.learning.activeEnrollments },
          ]}
        />
        <StatCard
          title={t('dashboard.questions.title')}
          value={data.questions.total}
          icon={<CircleHelp aria-hidden="true" className="size-6" />}
          to={canSeeQuestions ? '/admin/questions' : undefined}
          details={[
            { label: t('common:enums.questionStatus.Pending'), value: data.questions.pending },
            { label: t('common:enums.questionStatus.Published'), value: data.questions.published },
          ]}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
        <AdminCard title={t('dashboard.content.byStatus')}>
          <MeterList
            emptyLabel={t('dashboard.content.empty')}
            rows={CONTENT_STATUSES.map((status) => ({
              key: status,
              label: t(`common:enums.contentStatus.${status}`),
              value: data.content[STATUS_COUNT_KEYS[status]] ?? 0,
              to: canSeeContent ? `/admin/content?status=${status}` : undefined,
            }))}
          />
        </AdminCard>
        <AdminCard title={t('dashboard.content.byType')}>
          <MeterList
            emptyLabel={t('dashboard.content.empty')}
            rows={data.content.byType.map((entry) => ({
              key: entry.type,
              label: t(`common:enums.contentType.${entry.type}`),
              value: entry.count,
              to: canSeeContent ? `/admin/content?type=${entry.type}` : undefined,
            }))}
          />
        </AdminCard>
        <AdminCard title={t('dashboard.questions.pipeline')}>
          <MeterList
            emptyLabel={t('dashboard.questions.empty')}
            rows={QUESTION_STATUSES.map((status) => ({
              key: status,
              label: t(`common:enums.questionStatus.${status}`),
              value: data.questions[QUESTION_COUNT_KEYS[status]],
              to: canSeeQuestions ? `/admin/questions?status=${status}` : undefined,
            }))}
          />
        </AdminCard>
        <AdminCard title={t('dashboard.learning.title')}>
          <MeterList
            emptyLabel={t('common:state.empty')}
            rows={[
              { key: 'academies', label: t('dashboard.learning.academies'), value: data.learning.academies },
              { key: 'courses', label: t('dashboard.learning.courses'), value: data.learning.courses },
              { key: 'lessons', label: t('dashboard.learning.lessons'), value: data.learning.lessons },
              { key: 'active', label: t('dashboard.learning.activeEnrollments'), value: data.learning.activeEnrollments },
              { key: 'completed', label: t('dashboard.learning.completedEnrollments'), value: data.learning.completedEnrollments },
            ]}
          />
        </AdminCard>
      </div>
    </div>
  );
}

function RecentContentTable() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const recent = useRecentContent(8);
  const canOpen = permissions.has(PERMISSIONS.contentView);

  const columns: Column<RecentContent>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) =>
        canOpen ? (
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
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={CONTENT_STATUS_TONES[row.status]}>{t(`common:enums.contentStatus.${row.status}`)}</Badge>,
    },
    { key: 'station', header: t('common:fields.station'), cell: (row) => <span dir="auto">{row.stationName}</span> },
    { key: 'createdAt', header: t('common:fields.createdAt'), cell: (row) => format.dateTime(row.createdAt) },
  ];

  return (
    <AdminCard title={t('dashboard.recent.title')}>
      {recent.isError ? null : (
        <DataTable
          caption={t('dashboard.recent.title')}
          columns={columns}
          rows={recent.data}
          rowKey={(row) => row.id}
          loading={recent.isPending}
          emptyTitle={t('dashboard.recent.empty')}
        />
      )}
    </AdminCard>
  );
}

export function DashboardPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const statistics = useDashboardStatistics();

  return (
    <AdminPage
      title={t('nav.dashboard')}
      description={t('dashboard.subtitle')}
      actions={
        <>
          {statistics.data ? <span className="text-sm font-medium text-ink-muted">{t('dashboard.generatedAt', { time: format.dateTime(statistics.data.generatedAt) })}</span> : null}
          <Button
            variant="outline"
            loading={statistics.isRefetching}
            icon={<RefreshCw aria-hidden="true" className="size-4" />}
            onClick={() => void statistics.refetch()}
          >
            {t('dashboard.refresh')}
          </Button>
        </>
      }
    >
      <QueryState
        query={statistics}
        skeleton={
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-44" />
            ))}
          </div>
        }
      >
        {(data) => <StatisticsView data={data} />}
      </QueryState>
      <RecentContentTable />
    </AdminPage>
  );
}
