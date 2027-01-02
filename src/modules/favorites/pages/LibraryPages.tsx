import { Clock, Heart, History, Rss, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ContentCard, ContentGrid } from '@/modules/content/components/ContentCard';
import { EpisodeCard, PodcastCard } from '@/modules/podcasts/components/PodcastCards';
import { SeriesCard } from '@/modules/series/components/SeriesCard';
import { StationCard, StationGrid } from '@/modules/stations/components/StationCard';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, ConfirmDialog, EmptyState, LinkButton, Pagination, SectionHeading, Tabs } from '@/shared/ui';
import type { TabItem } from '@/shared/ui';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';

import { useFavorites, useFollowing, useFollowingFeed, useForgetWatched, useWatchHistory, useWatchLaterList } from '../hooks/useLibrary';
import type { FavoriteItem, FavoriteType, WatchItem } from '../types/favorites.types';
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

  if (item.series) {
    return <SeriesCard series={item.series} shape="wide" />;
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

/** What the member saved to watch later, newest first. */
export function WatchLaterPage() {
  const { t } = useTranslation(['common', 'navigation']);
  const [page, setPage] = useState(1);
  const saved = useWatchLaterList({ page, pageSize: PAGE_SIZE });

  return (
    <>
      <Seo title={t('library.watchLaterTitle')} noIndex />
      <PageHero
        title={t('library.watchLaterTitle')}
        subtitle={t('library.watchLaterSubtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('library.watchLaterTitle') }]}
      />
      <div className="container-page py-10 sm:py-14">
        <QueryState
          query={saved}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={<Clock aria-hidden="true" className="size-10" />}
              title={t('library.watchLaterEmpty')}
              description={t('library.watchLaterEmptyHint')}
              action={
                <LinkButton to="/discover" variant="primary">
                  {t('library.browse')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <>
              <ContentGrid items={data.items} />
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-10" />
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}

function WatchedCard({ item, onForget, forgetting }: { item: WatchItem; onForget: () => void; forgetting: boolean }) {
  const { t } = useTranslation('common');
  const format = useFormatters();

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="min-h-0 flex-1">
        <ContentCard item={item.content} progress={item.isCompleted ? null : item} />
      </div>
      <div className="flex items-center justify-between gap-3 px-1 text-sm font-medium text-ink-muted">
        <span>
          {item.isCompleted ? t('library.watchedFully') : t('library.watchedOn')} <bdi>{format.date(item.watchedAt)}</bdi>
        </span>
        <button
          type="button"
          disabled={forgetting}
          onClick={onForget}
          aria-label={`${t('library.historyRemove')}: ${item.content.title}`}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold text-ink-muted hover:bg-mist hover:text-danger disabled:opacity-60"
        >
          <X aria-hidden="true" className="size-4" />
          {t('library.historyRemove')}
        </button>
      </div>
    </div>
  );
}

/** What the member watched, most recent first, with the place they stopped at. They can take items out or clear it all. */
export function WatchHistoryPage() {
  const { t } = useTranslation(['common', 'navigation']);
  const [page, setPage] = useState(1);
  const [clearing, setClearing] = useState(false);
  const history = useWatchHistory(page);
  const forget = useForgetWatched();

  return (
    <>
      <Seo title={t('library.historyTitle')} noIndex />
      <PageHero
        title={t('library.historyTitle')}
        subtitle={t('library.historySubtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('library.historyTitle') }]}
        actions={
          history.data && history.data.items.length > 0 ? (
            <Button variant="outlineLight" icon={<Trash2 aria-hidden="true" className="size-5" />} onClick={() => setClearing(true)}>
              {t('library.historyClear')}
            </Button>
          ) : undefined
        }
      />
      <div className="container-page py-10 sm:py-14">
        <QueryState
          query={history}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={<History aria-hidden="true" className="size-10" />}
              title={t('library.historyEmpty')}
              description={t('library.historyEmptyHint')}
              action={
                <LinkButton to="/discover" variant="primary">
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
                  <li key={item.content.id} className={cardItemClasses({ rail: false })}>
                    <WatchedCard item={item} forgetting={forget.isPending} onForget={() => forget.mutate(item.content.id)} />
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-10" />
            </>
          )}
        </QueryState>
      </div>
      <ConfirmDialog
        open={clearing}
        title={t('library.historyClear')}
        body={t('library.historyClearBody')}
        confirmLabel={t('library.historyClear')}
        loading={forget.isPending}
        onCancel={() => setClearing(false)}
        onConfirm={() =>
          forget.mutate(null, {
            onSettled: () => {
              setClearing(false);
              setPage(1);
            },
          })
        }
      />
    </>
  );
}
