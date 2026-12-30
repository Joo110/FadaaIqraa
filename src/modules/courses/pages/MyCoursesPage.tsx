import { GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, EmptyState, LinkButton } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui';

import { ProgressBar } from '../components/CourseCard';
import { useMyEnrollments } from '../hooks/useCourses';
import type { Enrollment, EnrollmentStatus } from '../types/course.types';

const STATUS_TONES: Record<EnrollmentStatus, BadgeTone> = {
  Active: 'gold',
  Completed: 'green',
  Cancelled: 'neutral',
};

function EnrollmentCard({ enrollment }: { enrollment: Enrollment }) {
  const { t } = useTranslation(['academies', 'common']);
  const format = useFormatters();
  const coursePath = `/courses/${encodeURIComponent(enrollment.courseSlug)}`;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card sm:flex-row">
      <SmartImage
        src={enrollment.courseThumbnailUrl}
        alt=""
        className="aspect-video w-full shrink-0 sm:aspect-auto sm:w-56"
        sizes="(min-width: 640px) 224px, 100vw"
        fallback={<PatternArt icon={<GraduationCap className="size-12" />} />}
      />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-xl font-bold text-primary">
            <Link to={coursePath} className="hover:underline">
              {enrollment.courseTitle}
            </Link>
          </h2>
          <Badge tone={STATUS_TONES[enrollment.status]}>{t(`common:enums.enrollmentStatus.${enrollment.status}`)}</Badge>
        </div>
        <p className="text-base text-ink-muted">
          {t('myCourses.enrolledAt')}: {format.date(enrollment.enrolledAt)}
        </p>
        <ProgressBar
          percent={enrollment.progressPercent}
          label={t('myCourses.lessonsDone', { completed: enrollment.completedLessons, total: enrollment.totalLessons })}
        />
        {enrollment.status === 'Active' ? (
          <div className="pt-1">
            <LinkButton to={coursePath} variant="primary" size="sm">
              {t('myCourses.continue')}
            </LinkButton>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function MyCoursesPage() {
  const { t } = useTranslation(['academies', 'navigation']);
  const enrollments = useMyEnrollments();

  return (
    <>
      <Seo title={t('myCourses.title')} noIndex />
      <PageHero
        title={t('myCourses.title')}
        subtitle={t('myCourses.subtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('myCourses.title') }]}
      />
      <div className="container-page py-10 sm:py-14">
        <QueryState
          query={enrollments}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              title={t('myCourses.empty')}
              action={
                <LinkButton to="/learn" variant="primary">
                  {t('myCourses.browse')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <ul className="flex flex-col gap-5">
              {data.items.map((enrollment) => (
                <li key={enrollment.id}>
                  <EnrollmentCard enrollment={enrollment} />
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
    </>
  );
}
