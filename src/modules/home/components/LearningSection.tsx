import { GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { AcademyCard } from '@/modules/academies/components/AcademyCard';
import type { AcademySummary } from '@/modules/academies/types/academy.types';
import { CourseCard } from '@/modules/courses/components/CourseCard';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import { RailImages } from '@/shared/components/SmartImage';
import { Rail } from '@/shared/ui/Rail';

export function LearningSection({ academies, courses }: { academies: AcademySummary[]; courses: CourseSummary[] }) {
  const { t } = useTranslation('home');

  if (academies.length === 0 && courses.length === 0) {
    return null;
  }

  return (
    <section className="relative bg-ivory py-10 sm:py-12">
      <div aria-hidden="true" className="pattern-green absolute inset-0 opacity-15" />
      <div className="container-page relative flex flex-col gap-10">
        <RailImages rail>
          {academies.length > 0 ? (
            <Rail
              tone="light"
              title={t('academies.title')}
              subtitle={t('academies.subtitle')}
              icon={<GraduationCap aria-hidden="true" className="size-8" />}
              moreUrl="/academies"
              items={academies}
              itemKey={(academy) => academy.id}
            >
              {(academy) => <AcademyCard academy={academy} />}
            </Rail>
          ) : null}
          {courses.length > 0 ? (
            <Rail tone="light" as="h3" title={t('academies.featuredCourses')} moreUrl="/learn" items={courses} itemKey={(course) => course.id}>
              {(course) => <CourseCard course={course} />}
            </Rail>
          ) : null}
        </RailImages>
      </div>
    </section>
  );
}
