import { Heart, Rss } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ContentCard, ContentGrid } from '@/modules/content/components/ContentCard';
import { EpisodeCard, PodcastCard } from '@/modules/podcasts/components/PodcastCards';
import { StationCard, StationGrid } from '@/modules/stations/components/StationCard';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { EmptyState, LinkButton, Pagination, SectionHeading, Tabs } from '@/shared/ui';
import type { TabItem } from '@/shared/ui';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';

import { useFavorites, useFollowing, useFollowingFeed } from '../hooks/useLibrary';
import type { FavoriteItem, FavoriteType } from '../types/favorites.types';
import { FAVORITE_TYPES } from '../types/favorites.types';

type FavoriteTab = 'All' | FavoriteType;

const PAGE_SIZE = 12;

function FavoriteCard({ item }: { item: FavoriteItem }) {
  if (item.content) {
    return <ContentCard item={item.content} />;
  }

  if (item.podcast) {
    return <PodcastCard podcast={item.podcast} />;
  }

  if (item.episode) {
    return <EpisodeCard episode={item.episode} />;
  }

  return item.station ? <StationCard station={item.station} tone="light" /> : null;
}

export function FavoritesPage() {
  const { t } = useTranslation(['common', 'navigation']);
  const [tab, setTab] = useState<FavoriteTab>('All');
  const [page, setPage] = useState(1);
  const favorites = useFavorites({ type: tab === 'All' ? undefined : tab, page, pageSize: PAGE_SIZE });

  const tabs: TabItem<FavoriteTab>[] = [
    { id: 'All', label: t('library.tabs.All') },
    ...FAVORITE_TYPES.map((type) => ({ id: type, label: t(`library.tabs.${type}`) })),
  ];

  return (
    <>
      <Seo title={t('library.favoritesTitle')} noIndex />
      <PageHero
        title={t('library.favoritesTitle')}
        subtitle={t('library.favoritesSubtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('library.favoritesTitle') }]}
      />
      <div className="container-page py-10 sm:py-14">
        <Tabs
          label={t('library.favoritesTitle')}
          tabs={tabs}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
          }}
          className="mb-8"
        />
        <QueryState
          query={favorites}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={<Heart aria-hidden="true" className="size-10" />}
              title={t('library.favoritesEmpty')}
              description={t('library.favoritesEmptyHint')}
              action={
                <LinkButton to="/watch" variant="primary">
                  {t('library.browse')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <>
              <ul className={cardListClasses({ rail: false })}>
                {data.items.map((item) => (
                  <li key={item.id} className={cardItemClasses({ rail: false })}>
                    <FavoriteCard item={item} />
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-10" />
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}

export function FollowingPage() {
  const { t } = useTranslation(['common', 'navigation']);
  const [page, setPage] = useState(1);
  const following = useFollowing();
  const feed = useFollowingFeed({ page, pageSize: PAGE_SIZE });

  return (
    <>
      <Seo title={t('library.followingTitle')} noIndex />
      <PageHero
        title={t('library.followingTitle')}
        subtitle={t('library.followingSubtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('library.followingTitle') }]}
      />
      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        <QueryState
          query={following}
          isEmpty={(data) => data.length === 0}
          empty={
            <EmptyState
              icon={<Rss aria-hidden="true" className="size-10" />}
              title={t('library.followingEmpty')}
              description={t('library.followingEmptyHint')}
              action={
                <LinkButton to="/stations" variant="primary">
                  {t('library.browseChannels')}
                </LinkButton>
              }
            />
          }
        >
          {(stations) => (
            <>
              <section>
                <SectionHeading title={t('library.followedChannels')} />
                <StationGrid stations={stations} tone="light" />
              </section>
              <section>
                <SectionHeading title={t('library.latestFromFollowed')} />
                <QueryState query={feed} isEmpty={(data) => data.items.length === 0} empty={<EmptyState title={t('library.feedEmpty')} />}>
                  {(data) => (
                    <>
                      <ContentGrid items={data.items} />
                      <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-10" />
                    </>
                  )}
                </QueryState>
              </section>
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}
