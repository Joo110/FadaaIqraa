import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryState } from '@/shared/components/QueryState';
import { useListParams } from '@/shared/hooks/useListParams';
import { CardGridSkeleton, EmptyState, FilterSelect, Pagination, SearchInput, Tabs } from '@/shared/ui';
import type { SelectOption, TabItem } from '@/shared/ui';

import { useContentList } from '../hooks/useContent';
import { isContentType, PUBLIC_SORTS } from '../types/content.types';
import type { ContentSort, ContentType } from '../types/content.types';
import { ContentGrid } from './ContentCard';

const FILTER_KEYS = ['type', 'q', 'sort', 'section'] as const;

type TabId = ContentType | 'all';

export interface ContentBrowserProps {
  label: string;
  types: readonly ContentType[];
  allowAllTypes?: boolean;
  stationSlug?: string;
  sections?: SelectOption[];
  pageSize?: number;
}

function isPublicSort(value: string): value is ContentSort {
  return (PUBLIC_SORTS as readonly string[]).includes(value);
}

export function ContentBrowser({ label, types, allowAllTypes = false, stationSlug, sections, pageSize = 12 }: ContentBrowserProps) {
  const { t } = useTranslation(['media', 'common']);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);

  const fallbackTab: TabId = allowAllTypes ? 'all' : (types[0] ?? 'all');
  const activeTab: TabId = isContentType(filters.type) && types.includes(filters.type) ? filters.type : fallbackTab;
  const sort: ContentSort = isPublicSort(filters.sort) ? filters.sort : 'Latest';

  const query = useContentList({
    type: activeTab === 'all' ? undefined : activeTab,
    stationSlug,
    categoryId: filters.section || undefined,
    search: filters.q || undefined,
    sort,
    page,
    pageSize,
  });

  const tabs = useMemo<TabItem<TabId>[]>(() => {
    const typeTabs = types.map<TabItem<TabId>>((type) => ({ id: type, label: t(`common:enums.contentType.${type}`) }));
    return allowAllTypes ? [{ id: 'all', label: t('content.allTypes') }, ...typeTabs] : typeTabs;
  }, [types, allowAllTypes, t]);

  const sortOptions: SelectOption[] = PUBLIC_SORTS.filter((value) => value !== 'Latest').map((value) => ({
    value,
    label: t(`content.sort.${value}`),
  }));

  return (
    <div className="flex flex-col gap-6">
      {tabs.length > 1 ? (
        <Tabs label={t('content.typeLabel')} tabs={tabs} value={activeTab} onChange={(id) => setFilter('type', id === fallbackTab ? '' : id)} />
      ) : null}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('content.searchLabel')} className="lg:max-w-xl" />
        <div className="flex flex-wrap gap-4">
          {sections && sections.length > 0 ? (
            <FilterSelect
              label={t('common:fields.section')}
              value={filters.section}
              onValueChange={(value) => setFilter('section', value)}
              options={sections}
              allLabel={t('common:fields.all')}
            />
          ) : null}
          <FilterSelect
            label={t('content.sortLabel')}
            value={sort === 'Latest' ? '' : sort}
            onValueChange={(value) => setFilter('sort', value)}
            options={sortOptions}
            allLabel={t('content.sort.Latest')}
          />
        </div>
      </div>
      <section aria-label={label} aria-busy={query.isFetching}>
        <QueryState
          query={query}
          skeleton={<CardGridSkeleton count={8} />}
          isEmpty={(data) => data.items.length === 0}
          empty={
            hasFilters ? (
              <EmptyState title={t('common:state.emptyFiltered')} />
            ) : (
              <EmptyState title={t('content.empty')} description={t('content.emptyHint')} />
            )
          }
        >
          {(data) => (
            <div className="flex flex-col gap-8">
              <ContentGrid items={data.items} leading />
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
            </div>
          )}
        </QueryState>
      </section>
    </div>
  );
}
