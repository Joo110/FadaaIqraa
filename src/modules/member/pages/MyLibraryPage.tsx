import { Clock, Heart, History, LibraryBig, ListVideo, PlayCircle, Rss, SlidersHorizontal, Sparkles, UserRoundCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { ContentCard } from '@/modules/content/components/ContentCard';
import { usePreferredCountryCode } from '@/modules/countries/hooks/usePreferredCountry';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { RailImages } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { EmptyState, LinkButton, Rail } from '@/shared/ui';

import { PlaylistCard } from '../components/PlaylistCard';
import { ReasonCaption } from '../components/ReasonCaption';
import { useLibraryOverview, useRecommendations } from '../hooks/useMember';
import type { LibraryCounts, LibraryOverview } from '../types/member.types';

const RECOMMENDED_ON_HUB = 12;

interface Shelf {
  key: Exclude<keyof LibraryCounts, 'series'>;
  to: string;
  icon: LucideIcon;
}

/** Everything a member keeps, each with the page that lists it. */
const SHELVES: readonly Shelf[] = [
  { key: 'inProgress', to: '/account/history', icon: PlayCircle },
  { key: 'watchLater', to: '/account/watch-later', icon: Clock },
  { key: 'favorites', to: '/account/favorites', icon: Heart },
  { key: 'playlists', to: '/account/playlists', icon: ListVideo },
  { key: 'history', to: '/account/history', icon: History },
  { key: 'following', to: '/account/following', icon: Rss },
  { key: 'people', to: '/account/people', icon: UserRoundCheck },
];

function isEmpty(overview: LibraryOverview): boolean {
  const { counts } = overview;

  return counts.favorites + counts.watchLater + counts.history + counts.following + counts.people + counts.playlists === 0;
}

function Shelves({ counts }: { counts: LibraryCounts }) {
  const { t } = useTranslation('member');
  const format = useFormatters();

  return (
    <ul aria-label={t('library.shelvesLabel')} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
      {SHELVES.map(({ key, to, icon: Icon }) => (
        <li key={key}>
          <Link
            to={to}
            className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-4 shadow-card transition-shadow hover:border-primary/40 hover:shadow-raised"
          >
            <Icon aria-hidden="true" className="size-6 text-gold-strong" />
            <span className="text-2xl font-bold text-primary">{format.number(counts[key])}</span>
            <span className="text-sm font-semibold text-ink-muted">{t(`library.shelves.${key}`)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The first page of a member's library: how much they keep of everything, what they are in the middle of, what is
 * recommended to them and the first items of each list, each with the way to the whole list.
 */
export function MyLibraryPage() {
  const { t } = useTranslation(['member', 'navigation', 'common']);
  const overview = useLibraryOverview();
  const country = usePreferredCountryCode();
  const recommended = useRecommendations(RECOMMENDED_ON_HUB, country);

  return (
    <>
      <Seo title={t('library.title')} noIndex />
      <PageHero
        title={t('library.title')}
        subtitle={t('library.subtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('library.title') }]}
        actions={
          <>
            <LinkButton to="/account/playlists" variant="outlineLight" icon={<ListVideo aria-hidden="true" className="size-5" />}>
              {t('playlists.title')}
            </LinkButton>
            <LinkButton to="/account/preferences" variant="outlineLight" icon={<SlidersHorizontal aria-hidden="true" className="size-5" />}>
              {t('preferences.title')}
            </LinkButton>
          </>
        }
      />
      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        <QueryState query={overview}>
          {(data) => (
            <>
              <Shelves counts={data.counts} />
              {isEmpty(data) ? (
                <EmptyState
                  icon={<LibraryBig aria-hidden="true" className="size-10" />}
                  title={t('library.empty')}
                  description={t('library.emptyHint')}
                  action={
                    <LinkButton to="/discover" variant="primary">
                      {t('common:library.browse')}
                    </LinkButton>
                  }
                />
              ) : null}
              {data.continueWatching.length > 0 ? (
                <RailImages rail>
                  <Rail tone="light" title={t('library.continueWatching')} items={data.continueWatching} itemKey={(item) => item.content.id} moreUrl="/account/history">
                    {(item) => <ContentCard item={item.content} progress={item.isCompleted ? null : item} />}
                  </Rail>
                </RailImages>
              ) : null}
              {recommended.data && recommended.data.length > 0 ? (
                <RailImages rail>
                  <Rail
                    tone="light"
                    title={t('library.recommended')}
                    subtitle={t('library.recommendedHint')}
                    icon={<Sparkles aria-hidden="true" className="size-7" />}
                    items={recommended.data}
                    itemKey={(item) => item.content.id}
                    moreUrl="/account/recommendations"
                  >
                    {(item) => (
                      <div className="flex h-full flex-col gap-2">
                        <div className="min-h-0 flex-1">
                          <ContentCard item={item.content} />
                        </div>
                        <ReasonCaption reason={item.reason} subject={item.subject} />
                      </div>
                    )}
                  </Rail>
                </RailImages>
              ) : null}
              {data.watchLater.length > 0 ? (
                <RailImages rail>
                  <Rail tone="light" title={t('common:library.watchLaterTitle')} items={data.watchLater} itemKey={(item) => item.id} moreUrl="/account/watch-later">
                    {(item) => <ContentCard item={item} />}
                  </Rail>
                </RailImages>
              ) : null}
              {data.favorites.length > 0 ? (
                <RailImages rail>
                  <Rail tone="light" title={t('common:library.favoritesTitle')} items={data.favorites} itemKey={(item) => item.id} moreUrl="/account/favorites">
                    {(item) => <ContentCard item={item} />}
                  </Rail>
                </RailImages>
              ) : null}
              {data.playlists.length > 0 ? (
                <RailImages rail>
                  <Rail tone="light" title={t('playlists.title')} items={data.playlists} itemKey={(item) => item.id} moreUrl="/account/playlists">
                    {(playlist) => <PlaylistCard playlist={playlist} />}
                  </Rail>
                </RailImages>
              ) : null}
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}
