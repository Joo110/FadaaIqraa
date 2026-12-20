import { useTranslation } from 'react-i18next';

import { Seo } from '@/shared/components/Seo';
import { CardGridSkeleton, ErrorState } from '@/shared/ui';

import { CommunitySection } from '../components/CommunitySection';
import { ContentShowcase } from '../components/ContentShowcase';
import { HeroSection } from '../components/HeroSection';
import { LearningSection } from '../components/LearningSection';
import { PortalsSection } from '../components/PortalsSection';
import { QuickTiles } from '../components/QuickTiles';
import { LiveSection, StationsSection } from '../components/StationsSection';
import { useHome } from '../hooks/useHome';

export function HomePage() {
  const { t } = useTranslation();
  const home = useHome();

  return (
    <>
      <Seo title={t('brand.slogan')} description={t('meta.description')} />
      <HeroSection home={home.data} />
      <QuickTiles />
      {home.isPending ? (
        <div className="bg-deep py-12" aria-busy="true">
          <div className="container-page">
            <CardGridSkeleton tone="dark" count={8} />
          </div>
        </div>
      ) : home.isError ? (
        <div className="bg-deep py-12">
          <div className="container-page">
            <ErrorState tone="dark" error={home.error} onRetry={() => void home.refetch()} />
          </div>
        </div>
      ) : (
        <>
          <LiveSection stations={home.data.liveStations} />
          <StationsSection stations={home.data.stations} />
          <ContentShowcase home={home.data} />
          <LearningSection academies={home.data.academies} courses={home.data.featuredCourses} />
        </>
      )}
      <PortalsSection />
      <CommunitySection />
    </>
  );
}
