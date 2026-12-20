import { ChevronRight, GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PatternArt } from '@/shared/components/PatternArt';
import { SmartImage } from '@/shared/components/SmartImage';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';

import type { AcademySummary } from '../types/academy.types';

export function AcademyCard({ academy }: { academy: AcademySummary }) {
  const { t } = useTranslation('academies');

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-shadow hover:shadow-raised">
      <SmartImage
        src={academy.coverImageUrl ?? academy.logoUrl}
        alt=""
        fit={academy.coverImageUrl ? 'cover' : 'contain'}
        className="aspect-[16/9]"
        fallback={<PatternArt icon={<GraduationCap className="size-12" />} caption={String(academy.number).padStart(2, '0')} />}
      />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-xl font-bold leading-9 text-primary">
          <Link to={`/academies/${academy.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
            {academy.name}
          </Link>
        </h3>
        <p className="line-clamp-2 text-base text-ink-muted">{academy.specialization}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <Badge tone="gold">{t('academies.courseCount', { count: academy.publishedCourseCount })}</Badge>
          <span className="inline-flex items-center gap-1 text-sm font-bold text-primary">
            {t('academies.view')}
            <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function AcademyGrid({ academies, rail = false }: { academies: AcademySummary[]; rail?: boolean }) {
  return (
    <ul className={cardListClasses({ rail })}>
      {academies.map((academy) => (
        <li key={academy.id} className={cardItemClasses({ rail })}>
          <AcademyCard academy={academy} />
        </li>
      ))}
    </ul>
  );
}
