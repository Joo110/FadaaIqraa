import { CalendarClock, CircleCheck, Clock, Lock, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams } from 'react-router-dom';

import { loginPathFor, useSession } from '@/modules/authentication';
import { AvailableLanguages, contentTextAttributes, TranslationFallbackNotice } from '@/shared/components/ContentLanguage';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { courseData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, Button, ConfirmDialog, EmptyState, LinkButton, SectionHeading } from '@/shared/ui';

import { ProgressBar } from '../components/CourseCard';
import { lessonTypeIcon } from '../constants/lessonIcons';
import { useCancelEnrollment, useCourse, useEnroll, useEnrollmentForCourse } from '../hooks/useCourses';
import type { CourseDetails, Enrollment, LessonOutline } from '../types/course.types';

function EnrollmentPanel({ course, enrollment }: { course: CourseDetails; enrollment: Enrollment | undefined }) {
  const { t } = useTranslation(['academies', 'common']);
  const { status } = useSession();
  const location = useLocation();
  const enroll = useEnroll();
  const cancel = useCancelEnrollment();
  const [confirming, setConfirming] = useState(false);

  return (
    <aside className="flex w-full flex-col gap-4 rounded-3xl border border-gold/40 bg-surface p-6 text-ink shadow-raised lg:w-88">
      <ul className="flex flex-col gap-3 text-base">
        {course.instructorName ? (
          <li className="flex items-center gap-3">
            <UserRound aria-hidden="true" className="size-5 shrink-0 text-gold-strong" />
            <span>
              <span className="font-semibold text-ink-muted">{t('course.instructor')}: </span>
              {course.instructorName}
            </span>
          </li>
        ) : null}
        <li className="flex items-center gap-3">
          <Users aria-hidden="true" className="size-5 shrink-0 text-gold-strong" />
          {t('course.enrollmentCount', { count: course.enrollmentCount })}
        </li>
      </ul>
      {status !== 'authenticated' ? (
        <LinkButton to={loginPathFor(location.pathname)} variant="gold" size="lg" fullWidth>
          {t('course.loginToEnroll')}
        </LinkButton>
      ) : course.isEnrolled || enrollment ? (
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-2 text-lg font-bold text-primary">
            <CircleCheck aria-hidden="true" className="size-6" />
            {t('course.enrolled')}
          </p>
          {enrollment ? (
            <>
              <ProgressBar percent={enrollment.progressPercent} label={t('course.progress', { percent: enrollment.progressPercent })} />
              <Button variant="outline" onClick={() => setConfirming(true)}>
                {t('course.cancelEnrollment')}
              </Button>
            </>
          ) : null}
        </div>
      ) : (
        <Button variant="gold" size="lg" fullWidth loading={enroll.isPending} onClick={() => enroll.mutate(course.id)}>
          {t('course.enroll')}
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        title={t('common:confirm.actionTitle')}
        body={t('course.cancelConfirm')}
        confirmLabel={t('course.cancelEnrollment')}
        loading={cancel.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          if (enrollment) {
            cancel.mutate(enrollment.id, { onSettled: () => setConfirming(false) });
          }
        }}
      />
    </aside>
  );
}

function LessonRow({ lesson, courseSlug, enrollment }: { lesson: LessonOutline; courseSlug: string; enrollment: Enrollment | undefined }) {
  const { t } = useTranslation(['academies', 'common']);
  const format = useFormatters();
  const Icon = lessonTypeIcon(lesson.type);
  const accessible = lesson.isFreePreview || Boolean(enrollment);
  const completed = enrollment?.completedLessonIds.includes(lesson.id) ?? false;

  return (
    <li className="flex flex-col gap-2 border-t border-line px-4 py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-mist text-primary">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          {accessible ? (
            <Link to={`/courses/${encodeURIComponent(courseSlug)}/lessons/${lesson.id}`} className="text-lg font-bold text-primary hover:underline">
              <bdi>{lesson.title}</bdi>
            </Link>
          ) : (
            <span className="text-lg font-bold text-ink">
              <bdi>{lesson.title}</bdi>
            </span>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-ink-muted">
            <span>{t(`common:enums.lessonType.${lesson.type}`)}</span>
            {lesson.durationMinutes ? (
              <span className="inline-flex items-center gap-1">
                <Clock aria-hidden="true" className="size-4" />
                {t('course.totalMinutes', { count: lesson.durationMinutes })}
              </span>
            ) : null}
            {lesson.scheduledAt ? (
              <span className="inline-flex items-center gap-1">
                <CalendarClock aria-hidden="true" className="size-4" />
                {t('course.scheduledAt')}: {format.dateTime(lesson.scheduledAt)}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 ps-13 sm:ps-0">
        {completed ? (
          <Badge tone="green" icon={<CircleCheck aria-hidden="true" className="size-4" />}>
            {t('course.completed')}
          </Badge>
        ) : null}
        {lesson.isFreePreview ? <Badge tone="gold">{t('course.freePreview')}</Badge> : null}
        {!accessible ? (
          <Badge tone="neutral" icon={<Lock aria-hidden="true" className="size-4" />}>
            {t('course.enrolledOnly')}
          </Badge>
        ) : null}
      </div>
    </li>
  );
}

function CourseView({ course }: { course: CourseDetails }) {
  const { t } = useTranslation(['academies', 'navigation', 'common']);
  const enrollment = useEnrollmentForCourse(course.id);
  const academyName = course.academyName;
  const shownLanguage = course.displayLanguageCode || course.languageCode;
  const text = contentTextAttributes(shownLanguage);
  const modules = course.modules.map((module) => ({ ...module, lessons: module.lessons.filter((lesson) => lesson.isPublished) }));
  const hasLessons = modules.some((module) => module.lessons.length > 0);
  const identity = usePageIdentity();

  return (
    <>
      <Seo
        title={course.title}
        description={course.summary ?? course.description}
        image={course.thumbnailUrl}
        structuredData={courseData(identity.site, {
          title: course.title,
          description: course.summary ?? course.description,
          url: identity.url,
          imageUrl: course.thumbnailUrl,
          languageCode: course.languageCode,
        })}
      />
      <PageHero
        title={course.title}
        subtitle={course.summary}
        textLang={text.lang}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.learn'), to: '/learn' },
          { label: course.title },
        ]}
        eyebrow={
          <>
            <Badge tone="onDeep">{t(`common:enums.courseLevel.${course.level}`)}</Badge>
            <Link to={`/academies/${course.academySlug}`} className="rounded-full">
              <Badge tone="onDeep">{academyName}</Badge>
            </Link>
            <Badge tone="onDeep">
              <span dir="ltr" className="uppercase">
                {shownLanguage}
              </span>
            </Badge>
          </>
        }
        aside={<EnrollmentPanel course={course} enrollment={enrollment} />}
      />
      <div className="container-page flex flex-col gap-14 py-12 sm:py-16">
        <TranslationFallbackNotice languageCode={shownLanguage} />
        {course.description ? (
          <section className="flex flex-col gap-5">
            <SectionHeading title={t('course.about')} />
            <p {...text} className="prose-reading max-w-4xl">
              {course.description}
            </p>
            <AvailableLanguages codes={course.availableLanguages} />
          </section>
        ) : (
          <AvailableLanguages codes={course.availableLanguages} />
        )}
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('course.outline')} />
          {hasLessons ? (
            <div className="flex flex-col gap-4">
              {modules.map((module) => (
                <details key={module.id} open className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 bg-mist/60 px-4 py-4 text-xl font-bold text-primary sm:px-6">
                    <bdi>{module.title}</bdi>
                    <span className="text-base font-semibold text-ink-muted">{t('course.lessonCount', { count: module.lessons.length })}</span>
                  </summary>
                  {module.description ? (
                    <p dir="auto" className="px-4 pt-4 text-base text-ink-muted sm:px-6">
                      {module.description}
                    </p>
                  ) : null}
                  <ul>
                    {module.lessons.map((lesson) => (
                      <LessonRow key={lesson.id} lesson={lesson} courseSlug={course.slug} enrollment={enrollment} />
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          ) : (
            <EmptyState title={t('course.noOutline')} />
          )}
        </section>
      </div>
    </>
  );
}

export function CourseDetailsPage() {
  const { slug } = useParams();
  const query = useCourse(slug);

  return <QueryState detail query={query}>{(course) => <CourseView course={course} />}</QueryState>;
}
