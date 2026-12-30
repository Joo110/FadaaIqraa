import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LiveNowSection } from '@/modules/live/components/LiveSections';
import { DeferredSection } from '@/shared/components/DeferredSection';
import { Seo } from '@/shared/components/Seo';
import { ImageHold } from '@/shared/components/SmartImage';
import { CardGridSkeleton, ErrorState } from '@/shared/ui';

import { CommunitySection } from '../components/CommunitySection';
import { ContentShowcase } from '../components/ContentShowcase';
import { HomeRows } from '../components/HomeRows';
import { HeroBanners } from '../components/HeroBanners';
import { HeroSection } from '../components/HeroSection';
import { LearningSection } from '../components/LearningSection';
import { PortalsSection } from '../components/PortalsSection';
import { QuickTiles } from '../components/QuickTiles';
import { LiveSection, StationsSection } from '../components/StationsSection';
import { useHome } from '../hooks/useHome';
import { HOME_SECTION_KEYS, isHomeSectionKey } from '../types/home.types';
import type { HomeData, HomeSectionKey } from '../types/home.types';

/** One section of the home page. A section that finds nothing to show draws nothing. */
function HomeSectionView({ section, home }: { section: HomeSectionKey; home: HomeData }) {
  switch (section) {
    case 'live':
      return <LiveSection stations={home.liveStations} />;
    case 'stations':
      return <StationsSection stations={home.stations} />;
    case 'content':
      return (
        <DeferredSection id="home.content" placeholderClassName="bg-deep">
          <ContentShowcase home={home} />
          {/* The rows an administrator composed belong to this section and follow it. */}
          <HomeRows rows={home.rows ?? []} />
        </DeferredSection>
      );
    case 'learning':
      return (
        <DeferredSection id="home.learning" placeholderClassName="bg-ivory">
          <LearningSection academies={home.academies} courses={home.featuredCourses} />
        </DeferredSection>
      );
    case 'portals':
      return (
        <DeferredSection id="home.portals" placeholderClassName="bg-deep">
          <PortalsSection stations={home.stations} ready />
        </DeferredSection>
      );
    case 'community':
      return (
        <DeferredSection id="home.community" placeholderClassName="bg-mist/60">
          <CommunitySection />
        </DeferredSection>
      );
  }
}

/** How long after the picture of the first banner arrived the other pictures wait: time for it to be painted. */
const AFTER_FIRST_PICTURE_MS = 300;
/** A first picture that takes longer than this no longer keeps the rest of the page waiting. */
const FIRST_PICTURE_TIMEOUT_MS = 4000;

/** Set once the picture of the first banner was shown in this session: it is in the cache from then on. */
let firstPictureShown = false;

/**
 * Whether the pictures below the banners still have to wait for the picture of the first banner. That picture is
 * the largest thing on the first screen; on a phone with a slow connection the pictures of the cards below it would
 * otherwise be fetched alongside and delay it. They follow a moment after it arrived, or after a few seconds at most.
 */
function useFirstPictureHold(hasPicture: boolean): { hold: boolean; onFirstPicture: () => void } {
  const [released, setReleased] = useState(firstPictureShown);
  const timer = useRef<number | undefined>(undefined);
  const hold = hasPicture && !released;

  const releaseAfter = useCallback((milliseconds: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      firstPictureShown = true;
      setReleased(true);
    }, milliseconds);
  }, []);

  useEffect(() => {
    if (hold) {
      releaseAfter(FIRST_PICTURE_TIMEOUT_MS);
    }

    return () => window.clearTimeout(timer.current);
  }, [hold, releaseAfter]);

  const onFirstPicture = useCallback(() => releaseAfter(AFTER_FIRST_PICTURE_MS), [releaseAfter]);

  return { hold, onFirstPicture };
}

/** What the part of the page below the hero needs to know about the home request. */
interface HomeState {
  data: HomeData | undefined;
  isPending: boolean;
  error: unknown;
}

const HOME_PENDING: HomeState = { data: undefined, isPending: true, error: null };

export function HomePage() {
  const { t } = useTranslation();
  const home = useHome();
  const banners = home.data?.banners ?? [];
  const { hold, onFirstPicture } = useFirstPictureHold(Boolean(banners[0]?.imageUrl));
  const state = useMemo<HomeState>(() => ({ data: home.data, isPending: home.isPending, error: home.isError ? home.error : null }), [home.data, home.isPending, home.isError, home.error]);
  // The hero is drawn at once. Everything below it follows right after in small steps, between which the browser can
  // answer the visitor: drawn in one go, the whole page kept a phone busy for too long.
  const body = useDeferredValue(state, HOME_PENDING);
  const { refetch } = home;
  const retry = useCallback(() => void refetch(), [refetch]);

  return (
    <>
      <Seo title={t('brand.slogan')} description={t('meta.description')} />
      {banners.length > 0 ? <HeroBanners banners={banners} onFirstPicture={onFirstPicture} /> : <HeroSection home={home.data} />}
      <ImageHold hold={hold}>
        <HomeBody home={body} onRetry={retry} />
      </ImageHold>
    </>
  );
}

/** Everything below the hero of the home page. */
const HomeBody = memo(function HomeBody({ home, onRetry }: { home: HomeState; onRetry: () => void }) {
  // An API that does not send the list yet shows every section in the usual order.
  const sections = home.data?.sections ? home.data.sections.filter(isHomeSectionKey) : HOME_SECTION_KEYS;
  const data = home.data;
  const failed = home.error !== null;

  return (
    <>
      <QuickTiles />
      {/* A broadcast that is on air is announced first, whatever sections the home page is set to show. */}
      {data ? <LiveNowSection initial={data.liveBroadcasts ?? []} action /> : null}
      {home.isPending ? (
        <div className="bg-deep py-12" aria-busy="true">
          <div className="container-page">
            <CardGridSkeleton tone="dark" count={8} />
          </div>
        </div>
      ) : failed || !data ? (
        <div className="bg-deep py-12">
          <div className="container-page">
            <ErrorState tone="dark" error={home.error} onRetry={onRetry} />
          </div>
        </div>
      ) : (
        // The order, and which sections appear at all, is what an administrator set in the dashboard.
        sections.map((section) => <HomeSectionView key={section} section={section} home={data} />)
      )}
      {failed ? (
        // The sections that need nothing from the home request still give the visitor somewhere to go.
        <>
          <DeferredSection id="home.portals" placeholderClassName="bg-deep">
            <PortalsSection stations={undefined} ready />
          </DeferredSection>
          <DeferredSection id="home.community" placeholderClassName="bg-mist/60">
            <CommunitySection />
          </DeferredSection>
        </>
      ) : null}
    </>
  );
});
