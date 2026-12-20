import { Sparkles } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ContentGrid, useContentList } from '@/modules/content';
import type { ContentSummary, ContentType } from '@/modules/content';
import { CardGridSkeleton, EmptyState, ErrorState, SectionHeading, Tabs } from '@/shared/ui';

import type { HomeData } from '../types/home.types';

type CuratedTab = 'featured' | 'latest' | 'popular';
type TypeTab = 'videos' | 'audio' | 'articles' | 'lessons' | 'documentaries';
type ShowcaseTab = CuratedTab | TypeTab;

const TYPE_TABS: Record<TypeTab, { type: ContentType; to: string }> = {
  videos: { type: 'Video', to: '/watch?type=Video' },
  audio: { type: 'Audio', to: '/listen' },
  articles: { type: 'Article', to: '/library?type=Article' },
  lessons: { type: 'Lesson', to: '/watch?type=Lesson' },
  documentaries: { type: 'Documentary', to: '/watch?type=Documentary' },
};

const TAB_ORDER: readonly ShowcaseTab[] = ['featured', 'latest', 'popular', 'videos', 'audio', 'articles', 'lessons', 'documentaries'];
const SHOWCASE_SIZE = 8;

function isTypeTab(tab: ShowcaseTab): tab is TypeTab {
  return tab in TYPE_TABS;
}

function TypePanel({ tab }: { tab: TypeTab }) {
  const { t } = useTranslation('home');
  const query = useContentList({ type: TYPE_TABS[tab].type, sort: 'Latest', pageSize: SHOWCASE_SIZE });

  if (query.isPending) {
    return <CardGridSkeleton tone="dark" count={4} />;
  }

  if (query.isError) {
    return <ErrorState tone="dark" error={query.error} onRetry={() => void query.refetch()} />;
  }

  return <Items items={query.data.items} emptyLabel={t('content.empty')} />;
}

function Items({ items, emptyLabel }: { items: ContentSummary[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <EmptyState tone="dark" title={emptyLabel} />;
  }

  return <ContentGrid items={items} tone="dark" rail />;
}

export function ContentShowcase({ home }: { home: HomeData }) {
  const { t } = useTranslation(['home', 'common']);
  const panelId = useId();
  const [tab, setTab] = useState<ShowcaseTab>(home.featuredContent.length > 0 ? 'featured' : 'latest');

  const curated: Record<CuratedTab, ContentSummary[]> = {
    featured: home.featuredContent,
    latest: home.latestContent,
    popular: home.popularContent,
  };

  const viewAllPath = isTypeTab(tab) ? TYPE_TABS[tab].to : tab === 'popular' ? '/watch?sort=Popular' : '/watch';

  return (
    <section className="bg-deep py-12 sm:py-16">
      <div className="container-page flex flex-col gap-7">
        <SectionHeading
          tone="dark"
          icon={<Sparkles aria-hidden="true" className="size-8" />}
          title={t('content.title')}
          action={{ label: t('common:actions.viewAll'), to: viewAllPath }}
        />
        <Tabs
          tone="dark"
          label={t('content.tabsLabel')}
          value={tab}
          onChange={setTab}
          tabs={TAB_ORDER.map((id) => ({ id, label: t(`content.${id}`) }))}
        />
        <div id={panelId} role="tabpanel" aria-label={t(`content.${tab}`)}>
          {isTypeTab(tab) ? <TypePanel key={tab} tab={tab} /> : <Items items={curated[tab]} emptyLabel={t('content.empty')} />}
        </div>
      </div>
    </section>
  );
}
