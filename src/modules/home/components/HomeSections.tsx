import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/modules/authentication';
import { ContentCard } from '@/modules/content/components/ContentCard';
import { ContentTile } from '@/modules/content/components/ContentTiles';
import type { ContentTileVariant } from '@/modules/content';
import { usePreferredCountryCode } from '@/modules/countries/hooks/usePreferredCountry';
import { BroadcastCard } from '@/modules/live/components/BroadcastCard';
import { ReasonCaption } from '@/modules/member/components/ReasonCaption';
import { EpisodeCard, PodcastCard } from '@/modules/podcasts/components/PodcastCards';
import { SeriesCard } from '@/modules/series/components/SeriesCard';
import { RailImages } from '@/shared/components/SmartImage';
import { Button } from '@/shared/ui/Button';
import { Rail, RailSkeleton } from '@/shared/ui/Rail';
import { ErrorState } from '@/shared/ui/States';
import type { RailSize } from '@/shared/ui';

import { useCountrySections, useHomeSections, usePersonalSections } from '../hooks/useHome';
import type { HomeLayout, HomeLayoutEntry, HomeRowStyle, HomeSectionView } from '../types/home.types';

const TILE_VARIANTS: Readonly<Record<Exclude<HomeRowStyle, 'Standard'>, ContentTileVariant>> = {
  Cinematic: 'cinematic',
  Poster: 'poster',
  Featured: 'featured',
  Ranked: 'ranked',
};

const RAIL_SIZES: Readonly<Record<HomeRowStyle, RailSize>> = {
  Standard: 'standard',
  Cinematic: 'wide',
  Poster: 'poster',
  Featured: 'featured',
  Ranked: 'wide',
};

/** How far before the end of the page the next part is asked for: about a screen and a half, so it is there on arrival. */
const LOAD_AHEAD = '150% 0px';

function isSiteLink(url: string | null): url is string {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//');
}

/** One section of the home page: a rail of the cards that suit what it lists and the style the dashboard gave it. */
export function SectionRail({ section }: { section: HomeSectionView }) {
  const moreUrl = isSiteLink(section.moreUrl) ? section.moreUrl : null;

  if (section.kind === 'Broadcast') {
    return (
      <RailImages rail>
        <Rail title={section.title} items={section.broadcasts} itemKey={(item) => item.id} moreUrl={moreUrl}>
          {(broadcast) => <BroadcastCard broadcast={broadcast} tone="dark" />}
        </Rail>
      </RailImages>
    );
  }

  if (section.kind === 'Podcast') {
    return (
      <RailImages rail>
        <Rail title={section.title} items={section.podcasts} itemKey={(item) => item.id} moreUrl={moreUrl}>
          {(podcast) => <PodcastCard podcast={podcast} tone="dark" />}
        </Rail>
      </RailImages>
    );
  }

  if (section.kind === 'Episode') {
    return (
      <RailImages rail>
        <Rail title={section.title} items={section.episodes} itemKey={(item) => item.id} moreUrl={moreUrl}>
          {(episode) => <EpisodeCard episode={episode} tone="dark" />}
        </Rail>
      </RailImages>
    );
  }

  if (section.kind === 'Series') {
    return (
      <RailImages rail>
        <Rail title={section.title} items={section.series ?? []} itemKey={(item) => item.id} size="poster" moreUrl={moreUrl}>
          {(series) => <SeriesCard series={series} />}
        </Rail>
      </RailImages>
    );
  }

  const style = section.style in RAIL_SIZES ? section.style : 'Standard';
  const progress = new Map((section.progress ?? []).map((entry) => [entry.contentItemId, entry]));
  // A recommended item says which rule chose it, so the member can see why it is there and change the rules.
  const reasons = new Map((section.reasons ?? []).map((entry) => [entry.contentItemId, entry]));

  return (
    <RailImages rail>
      <Rail title={section.title} items={section.content} itemKey={(item) => item.id} size={RAIL_SIZES[style]} moreUrl={moreUrl}>
        {(item, index) => {
          const card =
            style === 'Standard' ? (
              <ContentCard item={item} tone="dark" progress={progress.get(item.id)} />
            ) : (
              <ContentTile item={item} variant={TILE_VARIANTS[style]} rank={index + 1} progress={progress.get(item.id)} />
            );
          const reason = reasons.get(item.id);

          return reason ? (
            <div className="flex h-full flex-col gap-2">
              <div className="min-h-0 flex-1">{card}</div>
              <ReasonCaption tone="dark" reason={reason.reason} subject={reason.subject} />
            </div>
          ) : (
            card
          );
        }}
      </Rail>
    </RailImages>
  );
}

function hasItems(section: HomeSectionView): boolean {
  return section.content.length + section.broadcasts.length + section.podcasts.length + section.episodes.length + (section.series?.length ?? 0) > 0;
}

export interface HomeLayoutViewProps {
  /** The first part of the page, as it came with the home answer. */
  layout: HomeLayout;
  /** Draws a built-in block. A block that has nothing to show draws nothing. */
  renderBlock: (key: string) => ReactNode;
}

/**
 * The home page below the hero: built-in blocks and sections in the one order the dashboard keeps. The first part
 * arrives with the page; the parts after it are asked for as the visitor comes near the end of what is there, so a
 * long page costs a phone nothing until it is scrolled. Personal sections are filled for the signed-in member; a
 * visitor sees only the one about the country chosen on this device, if there is one.
 */
export function HomeLayoutView({ layout, renderBlock }: HomeLayoutViewProps) {
  const { t } = useTranslation('home');
  const more = useHomeSections(layout);
  const sentinel = useRef<HTMLDivElement>(null);
  const pages = more.data?.pages;
  const last = pages?.[pages.length - 1];
  const hasMore = last ? last.hasMore : layout.hasMore;
  const { fetchNextPage, isFetching, isError } = more;

  const entries = useMemo<HomeLayoutEntry[]>(() => [...layout.entries, ...(pages ?? []).flatMap((page) => page.entries)], [layout.entries, pages]);
  const { status } = useSession();
  const country = usePreferredCountryCode();
  const wantsPersonal = entries.some((entry) => entry.kind === 'section' && entry.section.personal);
  // A section about a country needs no account: a visitor who chose a country on this device gets it too.
  const wantsCountry = entries.some((entry) => entry.kind === 'section' && entry.section.personal && entry.section.needsMember === false);
  const personal = usePersonalSections(wantsPersonal, country);
  const byCountry = useCountrySections(wantsCountry, country);
  const filled = status === 'authenticated' ? personal.data : byCountry.data;
  const personalById = useMemo(() => new Map((filled ?? []).map((section) => [section.id, section])), [filled]);

  useEffect(() => {
    const element = sentinel.current;

    if (!element || !hasMore || isFetching || isError) {
      return undefined;
    }

    if (typeof IntersectionObserver !== 'function') {
      void fetchNextPage();

      return undefined;
    }

    const observer = new IntersectionObserver(
      (observed) => {
        if (observed.some((entry) => entry.isIntersecting)) {
          void fetchNextPage();
        }
      },
      { rootMargin: LOAD_AHEAD },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [hasMore, isFetching, isError, fetchNextPage, entries.length]);

  return (
    <>
      {entries.map((entry) => {
        if (entry.kind === 'block') {
          return <div key={`block:${entry.key}`}>{renderBlock(entry.key)}</div>;
        }

        const section = entry.section.personal ? personalById.get(entry.section.id) : entry.section;

        if (!section || !hasItems(section)) {
          return null;
        }

        return (
          <div key={`section:${section.id}`} className="bg-deep py-8 sm:py-10">
            <div className="container-page">
              <SectionRail section={section} />
            </div>
          </div>
        );
      })}
      {hasMore ? (
        <div ref={sentinel} className="bg-deep py-8 sm:py-10">
          <div className="container-page">
            {isError ? (
              <ErrorState tone="dark" error={more.error} onRetry={() => void fetchNextPage()} />
            ) : isFetching ? (
              <RailSkeleton />
            ) : (
              // Reached when the page is short or the browser cannot watch the scrolling: the rest is one press away.
              <div className="flex justify-center">
                <Button variant="outlineLight" onClick={() => void fetchNextPage()}>
                  {t('sections.more')}
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
