import { GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { AcademyGrid } from '@/modules/academies/components/AcademyCard';
import type { AcademySummary } from '@/modules/academies/types/academy.types';
import { CourseGrid } from '@/modules/courses/components/CourseCard';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import { SectionHeading } from '@/shared/ui';

export function LearningSection({ academies, courses }: { academies: AcademySummary[]; courses: CourseSummary[] }) {
  const { t } = useTranslation(['home', 'common']);

  if (academies.length === 0 && courses.length === 0) {
    return null;
  }

  return (
    <section className="relative bg-ivory py-12 sm:py-16">
      <div aria-hidden="true" className="pattern-green absolute inset-0 opacity-15" />
      <div className="container-page relative flex flex-col gap-10">
        {academies.length > 0 ? (
          <div className="flex flex-col gap-8">
            <SectionHeading
              icon={<GraduationCap aria-hidden="true" className="size-8" />}
              title={t('academies.title')}
              subtitle={t('academies.subtitle')}
              action={{ label: t('common:actions.viewAll'), to: '/academies' }}
            />
            <AcademyGrid academies={academies} rail />
          </div>
        ) : null}
        {courses.length > 0 ? (
          <div className="flex flex-col gap-6">
            <SectionHeading as="h3" title={t('academies.featuredCourses')} action={{ label: t('common:actions.viewAll'), to: '/learn' }} />
            <CourseGrid courses={courses} rail />
          </div>
        ) : null}
      </div>
    </section>
  );
}
