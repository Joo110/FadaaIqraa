import { GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { CountryLabel } from '@/modules/countries';
import { CourseGrid } from '@/modules/courses/components/CourseCard';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { academyData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, CardGridSkeleton, EmptyState, SectionHeading } from '@/shared/ui';

import { AcademyGrid } from '../components/AcademyCard';
import { useAcademies, useAcademy } from '../hooks/useAcademies';
import type { AcademyDetails } from '../types/academy.types';

export function AcademiesPage() {
  const { t } = useTranslation(['academies', 'navigation']);
  const academies = useAcademies();

  return (
    <>
      <Seo title={t('academies.title')} description={t('academies.subtitle')} />
      <PageHero
        title={t('academies.title')}
        subtitle={t('academies.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.academies') }]}
      />
      <div className="bg-mist/40">
        <div className="container-page py-10 sm:py-14">
          <QueryState query={academies} skeleton={<CardGridSkeleton count={10} />} isEmpty={(items) => items.length === 0}>
            {(items) => <AcademyGrid academies={items} leading />}
          </QueryState>
        </div>
      </div>
    </>
  );
}

function AcademyView({ academy }: { academy: AcademyDetails }) {
  const { t } = useTranslation(['academies', 'navigation']);
  const name = academy.name;
  const specialization = academy.specialization;
  const description = academy.description ?? '';
  const identity = usePageIdentity();

  return (
    <>
      <Seo
        title={name}
        description={description || specialization}
        image={academy.coverImageUrl ?? academy.logoUrl}
        structuredData={academyData(identity.site, { name, description: description || specialization, url: identity.url, logoUrl: academy.logoUrl })}
      />
      <PageHero
        title={name}
        subtitle={specialization}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.academies'), to: '/academies' },
          { label: name },
        ]}
        eyebrow={
          <>
            <Badge tone="onDeep">{t('academies.number', { number: academy.number })}</Badge>
            <Badge tone="onDeep">{t('academies.courseCount', { count: academy.courses.length })}</Badge>
            {academy.countryCode ? (
              <Badge tone="onDeep">
                <CountryLabel code={academy.countryCode} linked flagClassName="w-5" />
              </Badge>
            ) : null}
          </>
        }
        aside={
          <SmartImage
            src={academy.logoUrl ?? academy.coverImageUrl}
            alt={name}
            fit={academy.logoUrl ? 'contain' : 'cover'}
            priority="high"
            className="size-40 rounded-3xl border border-gold/40 bg-[#fcf4e9] sm:size-48"
            sizes="192px"
            fallback={<PatternArt icon={<GraduationCap className="size-16" />} />}
          />
        }
      />
      <div className="container-page flex flex-col gap-14 py-12 sm:py-16">
        <section className="flex flex-col gap-5">
          <SectionHeading title={t('academies.about')} />
          <p dir="auto" className="prose-reading max-w-4xl">
            {description || t('academies.noDescription')}
          </p>
        </section>
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('academies.courses')} />
          {academy.courses.length > 0 ? <CourseGrid courses={academy.courses} /> : <EmptyState title={t('academies.noCourses')} />}
        </section>
      </div>
    </>
  );
}

export function AcademyDetailsPage() {
  const { slug } = useParams();
  const query = useAcademy(slug);

  return <QueryState detail query={query}>{(academy) => <AcademyView academy={academy} />}</QueryState>;
}
