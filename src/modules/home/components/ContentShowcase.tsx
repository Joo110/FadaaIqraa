import { Sparkles } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ContentCard } from '@/modules/content/components/ContentCard';
import { useContentList } from '@/modules/content/hooks/useContent';
import type { ContentSummary, ContentType } from '@/modules/content';
import { useRegionName } from '@/modules/countries/hooks/useCountries';
import { usePreferredCountryCode } from '@/modules/countries/hooks/usePreferredCountry';
import { RailImages } from '@/shared/components/SmartImage';
import { Rail, RailSkeleton } from '@/shared/ui/Rail';
import { EmptyState, ErrorState } from '@/shared/ui/States';
import { Tabs } from '@/shared/ui/Tabs';

import type { HomeData } from '../types/home.types';

type CuratedTab = 'featured' | 'latest' | 'popular';
type TypeTab = 'videos' | 'audio' | 'articles' | 'lessons' | 'documentaries';
/** `country` lists the latest from the country the visitor chose; it is there only for a visitor who chose one. */
type ShowcaseTab = CuratedTab | TypeTab | 'country';

const TYPE_TABS: Record<TypeTab, { type: ContentType; to: string }> = {
  videos: { type: 'Video', to: '/watch?type=Video' },
  audio: { type: 'Audio', to: '/listen' },
  articles: { type: 'Article', to: '/library?type=Article' },
  lessons: { type: 'Lesson', to: '/watch?type=Lesson' },
  documentaries: { type: 'Documentary', to: '/watch?type=Documentary' },
};

const TAB_ORDER: readonly ShowcaseTab[] = ['featured', 'latest', 'popular', 'country', 'videos', 'audio', 'articles', 'lessons', 'documentaries'];
const SHOWCASE_SIZE = 8;

function isTypeTab(tab: ShowcaseTab): tab is TypeTab {
  return tab in TYPE_TABS;
}

/**
 * What a tab lists: the lists that came with the home answer, or the latest of one kind or of one country, asked for
 * when its tab is chosen.
 */
function useTabItems(tab: ShowcaseTab, curated: Record<CuratedTab, ContentSummary[]>, countryCode: string | null) {
  const typeTab = isTypeTab(tab) ? tab : null;
  const asked = typeTab !== null || tab === 'country';
  const query = useContentList(
    tab === 'country' ? { country: countryCode ?? undefined, sort: 'Latest', pageSize: SHOWCASE_SIZE } : { type: typeTab ? TYPE_TABS[typeTab].type : undefined, sort: 'Latest', pageSize: SHOWCASE_SIZE },
    asked,
  );

  if (!asked) {
    return { items: curated[tab as CuratedTab], isPending: false, error: null, retry: () => undefined };
  }

  // While the answer for a newly chosen tab is on its way, the cards of the tab before it are not passed off as its own.
  const waiting = query.isPending || query.isPlaceholderData;

  return { items: waiting ? [] : (query.data?.items ?? []), isPending: waiting, error: query.isError ? query.error : null, retry: () => void query.refetch() };
}

export function ContentShowcase({ home }: { home: HomeData }) {
  const { t } = useTranslation(['home', 'common']);
  const panelId = useId();
  const [chosenTab, setTab] = useState<ShowcaseTab>(home.featuredContent.length > 0 ? 'featured' : 'latest');
  const countryCode = usePreferredCountryCode();
  const regionName = useRegionName();
  const countryName = countryCode ? (regionName(countryCode) ?? countryCode) : '';
  // A visitor who forgets the country while its tab is open goes back to the first one.
  const tab: ShowcaseTab = chosenTab === 'country' && !countryCode ? 'latest' : chosenTab;
  const tabLabel = (id: ShowcaseTab) => (id === 'country' ? t('country.title', { country: countryName }) : t(`content.${id}`));

  const curated: Record<CuratedTab, ContentSummary[]> = {
    featured: home.featuredContent,
    latest: home.latestContent,
    popular: home.popularContent,
  };

  const viewAllPath = isTypeTab(tab) ? TYPE_TABS[tab].to : tab === 'country' && countryCode ? `/countries/${countryCode}` : tab === 'popular' ? '/watch?sort=Popular' : '/watch';
  const { items, isPending, error, retry } = useTabItems(tab, curated, countryCode);

  return (
    <section className="bg-deep py-10 sm:py-12">
      <div className="container-page">
        <RailImages rail>
          <Rail
            title={t('content.title')}
            icon={<Sparkles aria-hidden="true" className="size-8" />}
            moreUrl={viewAllPath}
            moreLabel={tab === 'country' ? t('country.open') : undefined}
            items={items}
            itemKey={(item) => item.id}
            toolbar={
              <Tabs
                tone="dark"
                label={t('content.tabsLabel')}
                value={tab}
                onChange={setTab}
                tabs={TAB_ORDER.filter((id) => id !== 'country' || countryCode !== null).map((id) => ({ id, label: tabLabel(id) }))}
              />
            }
            panel={{ id: panelId, label: tabLabel(tab) }}
            empty={
              isPending ? (
                <RailSkeleton bare count={4} />
              ) : error ? (
                <ErrorState tone="dark" error={error} onRetry={retry} />
              ) : (
                <EmptyState tone="dark" title={tab === 'country' ? t('country.empty', { country: countryName }) : t('content.empty')} />
              )
            }
          >
            {(item) => <ContentCard item={item} tone="dark" />}
          </Rail>
        </RailImages>
      </div>
    </section>
  );
}
