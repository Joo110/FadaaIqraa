import { BookOpenText, Clock, GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { contentTextAttributes } from '@/shared/components/ContentLanguage';
import { PatternArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, RailImages, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';
import { cn } from '@/shared/utils/cn';

import type { CourseSummary } from '../types/course.types';

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink-muted">{label}</span>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2.5 overflow-hidden rounded-full bg-mist">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function CourseCard({ course, tone = 'light', imagePriority }: { course: CourseSummary; tone?: 'light' | 'dark'; imagePriority?: ImagePriority }) {
  const { t } = useTranslation(['academies', 'common']);
  const dark = tone === 'dark';
  const text = contentTextAttributes(course.displayLanguageCode || course.languageCode);

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow',
        dark ? 'border-gold/25 bg-deep-raised hover:border-gold/70' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <SmartImage
        src={course.thumbnailUrl}
        alt=""
        priority={imagePriority}
        className="aspect-video"
        fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<GraduationCap className="size-12" />} />}
      />
      <div className="absolute start-3 top-3">
        <Badge tone="gold">{t(`common:enums.courseLevel.${course.level}`)}</Badge>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 {...text} className={cn('line-clamp-2 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
          <Link to={`/courses/${encodeURIComponent(course.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
            {course.title}
          </Link>
        </h3>
        {course.summary ? (
          <p {...text} className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
            {course.summary}
          </p>
        ) : null}
        <p className={cn('text-sm font-semibold', dark ? 'text-gold' : 'text-primary')}>
          <bdi>{course.academyName}</bdi>
        </p>
        <div className={cn('mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm font-medium', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          <span className="inline-flex items-center gap-1.5">
            <BookOpenText aria-hidden="true" className="size-4" />
            {t('course.lessonCount', { count: course.lessonCount })}
          </span>
          {course.totalDurationMinutes > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden="true" className="size-4" />
              {t('course.totalMinutes', { count: course.totalDurationMinutes })}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export interface CourseGridProps {
  courses: CourseSummary[];
  tone?: 'light' | 'dark';
  rail?: boolean;
  /** True for the list that opens a page: its first images are on the first screen and load with the page. */
  leading?: boolean;
}

export function CourseGrid({ courses, tone = 'light', rail = false, leading = false }: CourseGridProps) {
  return (
    <RailImages rail={rail}>
      <ul className={cardListClasses({ rail })}>
        {courses.map((course, index) => (
          <li key={course.id} className={cardItemClasses({ rail })}>
            <CourseCard course={course} tone={tone} imagePriority={leadingImagePriority(index, leading)} />
          </li>
        ))}
      </ul>
    </RailImages>
  );
}
