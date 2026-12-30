import { ArrowUpRight, CircleCheck, FileText, Lock, LogIn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router-dom';

import { loginPathFor } from '@/modules/authentication';
import { ApiError } from '@/shared/api';
import { AudioPlayer } from '@/shared/components/media/AudioPlayer';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { contentTextAttributes, TranslationFallbackNotice } from '@/shared/components/ContentLanguage';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, EmptyState, ErrorState, LinkButton, PageLoader, SectionHeading } from '@/shared/ui';

import { useCompleteLesson, useEnrollmentForCourse, useLesson } from '../hooks/useCourses';
import type { Lesson } from '../types/course.types';

function LessonView({ lesson, courseSlug }: { lesson: Lesson; courseSlug: string }) {
  const { t } = useTranslation(['academies', 'navigation', 'common']);
  const format = useFormatters();
  const enrollment = useEnrollmentForCourse(lesson.courseId);
  const complete = useCompleteLesson();
  const completed = enrollment?.completedLessonIds.includes(lesson.id) ?? false;
  const coursePath = `/courses/${encodeURIComponent(lesson.courseSlug || courseSlug)}`;
  const hasContent = Boolean(lesson.mediaUrl || lesson.body);
  const shownLanguage = lesson.displayLanguageCode || lesson.languageCode;
  const text = contentTextAttributes(shownLanguage);

  return (
    <>
      <Seo title={lesson.title} description={lesson.summary} noIndex />
      <PageHero
        title={lesson.title}
        subtitle={lesson.summary}
        textLang={text.lang}
        breadcrumbs={[
          { label: t('navigation:main.learn'), to: '/learn' },
          { label: lesson.courseTitle, to: coursePath },
          { label: lesson.title },
        ]}
        eyebrow={
          <>
            <Badge tone="onDeep">{lesson.moduleTitle}</Badge>
            <Badge tone="onDeep">{t(`common:enums.lessonType.${lesson.type}`)}</Badge>
            {lesson.scheduledAt ? <Badge tone="onDeep">{`${t('course.scheduledAt')}: ${format.dateTime(lesson.scheduledAt)}`}</Badge> : null}
          </>
        }
        actions={
          <>
            <LinkButton to={coursePath} variant="outlineLight">
              {t('lesson.backToCourse')}
            </LinkButton>
            {completed ? (
              <Badge tone="green" icon={<CircleCheck aria-hidden="true" className="size-4" />}>
                {t('course.completed')}
              </Badge>
            ) : enrollment && enrollment.status === 'Active' ? (
              <Button
                variant="gold"
                loading={complete.isPending}
                icon={<CircleCheck aria-hidden="true" className="size-5" />}
                onClick={() => complete.mutate({ enrollmentId: enrollment.id, lessonId: lesson.id })}
              >
                {t('lesson.markComplete')}
              </Button>
            ) : null}
          </>
        }
      />
      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        <TranslationFallbackNotice languageCode={shownLanguage} />
        {lesson.type === 'Audio' ? (
          <AudioPlayer url={lesson.mediaUrl} title={lesson.title} subtitle={lesson.courseTitle} />
        ) : lesson.mediaUrl || lesson.type !== 'Text' ? (
          <div className="mx-auto w-full max-w-5xl">
            <VideoPlayer url={lesson.mediaUrl} title={lesson.title} live={lesson.type === 'LiveSession'} />
          </div>
        ) : null}

        {lesson.body ? (
          <article {...text} className="prose-reading mx-auto w-full max-w-4xl">
            {lesson.body}
          </article>
        ) : null}

        {!hasContent ? <EmptyState title={t('lesson.noContent')} /> : null}

        {lesson.materials.length > 0 ? (
          <section className="mx-auto flex w-full max-w-4xl flex-col gap-5">
            <SectionHeading title={t('lesson.materials')} />
            <ul className="flex flex-col gap-3">
              {lesson.materials.map((material) => (
                <li key={material.id}>
                  <a
                    href={material.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4 text-lg font-semibold text-primary shadow-card hover:border-primary"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <FileText aria-hidden="true" className="size-5 shrink-0 text-gold-strong" />
                      <span dir="auto" className="truncate">
                        {material.title}
                      </span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="size-5 shrink-0" />
                    <span className="sr-only">{t('common:a11y.externalLink')}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}

export function LessonPage() {
  const { t } = useTranslation(['academies', 'navigation', 'common']);
  const { slug = '', lessonId } = useParams();
  const location = useLocation();
  const query = useLesson(lessonId);
  const coursePath = `/courses/${encodeURIComponent(slug)}`;

  if (query.isPending) {
    return <PageLoader />;
  }

  if (query.isError) {
    const status = query.error instanceof ApiError ? query.error.status : 0;

    if (status === 401) {
      return (
        <div className="container-page py-16">
          <EmptyState
            icon={<LogIn aria-hidden="true" className="size-7 rtl:-scale-x-100" />}
            title={t('lesson.loginRequired')}
            action={
              <LinkButton to={loginPathFor(location.pathname)} variant="primary">
                {t('navigation:account.login')}
              </LinkButton>
            }
          />
        </div>
      );
    }

    if (status === 403) {
      return (
        <div className="container-page py-16">
          <EmptyState
            icon={<Lock aria-hidden="true" className="size-7" />}
            title={t('lesson.enrollRequired')}
            action={
              <LinkButton to={coursePath} variant="primary">
                {t('lesson.backToCourse')}
              </LinkButton>
            }
          />
        </div>
      );
    }

    return (
      <div className="container-page py-16">
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </div>
    );
  }

  return <LessonView lesson={query.data} courseSlug={slug} />;
}
