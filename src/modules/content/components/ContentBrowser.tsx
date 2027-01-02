import { X } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useRegisteredLanguages } from '@/i18n/useLanguages';
import { QueryState } from '@/shared/components/QueryState';
import { useListParams } from '@/shared/hooks/useListParams';
import { CardGridSkeleton, EmptyState, FilterSelect, Pagination, SearchInput, Tabs } from '@/shared/ui';
import type { SelectOption, TabItem } from '@/shared/ui';

import { useContentList } from '../hooks/useContent';
import { isContentType, PUBLIC_SORTS } from '../types/content.types';
import type { ContentSort, ContentType } from '../types/content.types';
import { ContentGrid } from './ContentCard';

const FILTER_KEYS = ['type', 'q', 'sort', 'section', 'station', 'language', 'featured'] as const;

type TabId = ContentType | 'all';

export interface ContentBrowserProps {
  label: string;
  types: readonly ContentType[];
  allowAllTypes?: boolean;
  stationSlug?: string;
  sections?: SelectOption[];
  pageSize?: number;
  /**
   * The browser of the whole catalogue: it can also be narrowed to a language and, through a link, to one channel
   * or to featured content. The browsers of a single page (a channel, the watch page) leave this off.
   */
  catalogue?: boolean;
  /** Set while the list of sections is on its way: the filter then holds its place, so the others do not move when it arrives. */
  sectionsPending?: boolean;
  /** Only content of this country (a two-letter code), of this scholar or presenter, or submitted by this representative. */
  country?: string;
  personId?: string;
  representativeId?: string;
}

function isPublicSort(value: string): value is ContentSort {
  return (PUBLIC_SORTS as readonly string[]).includes(value);
}

/** A section in the address is the id of a content category; anything else was typed by hand and is not a filter. */
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ContentBrowser({
  label,
  types,
  allowAllTypes = false,
  stationSlug,
  sections,
  pageSize = 12,
  catalogue = false,
  sectionsPending = false,
  country,
  personId,
  representativeId,
}: ContentBrowserProps) {
  const { t } = useTranslation(['media', 'common']);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const languages = useRegisteredLanguages();
  const station = catalogue ? filters.station : '';
  const language = catalogue ? filters.language : '';
  const featured = catalogue && filters.featured === 'true';
  const section = ID_PATTERN.test(filters.section) ? filters.section : '';

  const fallbackTab: TabId = allowAllTypes ? 'all' : (types[0] ?? 'all');
  const activeTab: TabId = isContentType(filters.type) && types.includes(filters.type) ? filters.type : fallbackTab;
  const sort: ContentSort = isPublicSort(filters.sort) ? filters.sort : 'Latest';

  const query = useContentList({
    type: activeTab === 'all' ? undefined : activeTab,
    stationSlug: stationSlug ?? (station || undefined),
    language: language || undefined,
    featured: featured || undefined,
    categoryId: section || undefined,
    search: filters.q || undefined,
    country,
    personId,
    representativeId,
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
          {(sections && sections.length > 0) || sectionsPending ? (
            <FilterSelect
              label={t('common:fields.section')}
              value={section}
              onValueChange={(value) => setFilter('section', value)}
              options={sections ?? []}
              allLabel={t('common:fields.all')}
              // The catalogue has three filters; a long name of a section must not push the others to a line of their own.
              className={catalogue ? 'sm:w-56' : undefined}
            />
          ) : null}
          {catalogue ? (
            <FilterSelect
              label={t('common:fields.language')}
              value={language}
              onValueChange={(value) => setFilter('language', value)}
              options={languages.map((entry) => ({ value: entry.backendCode, label: entry.nativeName }))}
              allLabel={t('common:fields.all')}
              className="sm:w-44"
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
      {station || featured ? (
        // What a link narrowed the list to and no control above shows: each can be taken off again.
        <ul aria-label={t('content.activeFilters')} className="flex flex-wrap gap-2">
          {station ? (
            <li>
              <button type="button" onClick={() => setFilter('station', '')} className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-mist px-3 py-1 text-sm font-semibold text-primary hover:border-primary">
                {t('content.onlyStation', { name: query.data?.items[0]?.stationName ?? station })}
                <X aria-hidden="true" className="size-4" />
                <span className="sr-only">{t('common:actions.clear')}</span>
              </button>
            </li>
          ) : null}
          {featured ? (
            <li>
              <button type="button" onClick={() => setFilter('featured', '')} className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-mist px-3 py-1 text-sm font-semibold text-primary hover:border-primary">
                {t('common:fields.featured')}
                <X aria-hidden="true" className="size-4" />
                <span className="sr-only">{t('common:actions.clear')}</span>
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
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
