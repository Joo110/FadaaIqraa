import { Radio } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { MAX_PAGE_SIZE } from '@/shared/api';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useListParams } from '@/shared/hooks/useListParams';
import { CardGridSkeleton, EmptyState, FilterSelect, SearchInput, SectionHeading, Tabs } from '@/shared/ui';
import type { TabItem } from '@/shared/ui';
import { thumbnailUrl } from '@/shared/utils/storedImages';

import { StationGrid } from '../components/StationCard';
import { useStationCategories, useStations } from '../hooks/useStations';
import { STATION_STATUSES } from '../types/station.types';
import type { StationStatus, StationSummary } from '../types/station.types';

const FILTER_KEYS = ['q', 'category', 'status'] as const;

function isStationStatus(value: string): value is StationStatus {
  return (STATION_STATUSES as readonly string[]).includes(value);
}

/** The small picture beside the name of a category. A picture that cannot be loaded leaves the name on its own. */
function CategoryPicture({ url }: { url: string }) {
  return (
    <img
      src={thumbnailUrl(url, 160)}
      alt=""
      width={56}
      height={56}
      loading="lazy"
      decoding="async"
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
      className="size-14 rounded-2xl border border-gold/30 object-cover"
    />
  );
}

export function StationsPage() {
  const { t } = useTranslation(['stations', 'navigation', 'common']);
  const { filters, hasFilters, setFilter } = useListParams(FILTER_KEYS);
  const categories = useStationCategories();
  const status = isStationStatus(filters.status) ? filters.status : undefined;

  const stations = useStations({
    search: filters.q || undefined,
    categorySlug: filters.category || undefined,
    status,
    // Subchannels are reached from the page of their main channel; a search still finds them.
    topLevelOnly: filters.q ? undefined : true,
    pageSize: MAX_PAGE_SIZE,
  });

  const categoryNames = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id, category.name])),
    [categories.data],
  );

  const categoryTabs = useMemo<TabItem[]>(
    () => [
      { id: '', label: t('list.allCategories') },
      // A category that holds no station offers nothing to filter by, so it gets no tab.
      ...(categories.data ?? [])
        .filter((category) => category.stationCount > 0 || category.slug === filters.category)
        .map((category) => ({ id: category.slug, label: category.name })),
    ],
    [categories.data, filters.category, t],
  );

  const groups = useMemo(() => {
    const byCategory = new Map<string, StationSummary[]>();

    for (const station of stations.data?.items ?? []) {
      const list = byCategory.get(station.categoryId) ?? [];
      list.push(station);
      byCategory.set(station.categoryId, list);
    }

    const ordered = (categories.data ?? [])
      .filter((category) => byCategory.has(category.id))
      .map((category) => ({ id: category.id, name: category.name, imageUrl: category.imageUrl, stations: byCategory.get(category.id) ?? [] }));

    const known = new Set(ordered.map((group) => group.id));
    const ungrouped = [...byCategory.entries()].filter(([id]) => !known.has(id)).flatMap(([, list]) => list);

    return ungrouped.length > 0 ? [...ordered, { id: 'other', name: t('navigation:main.stations'), imageUrl: null, stations: ungrouped }] : ordered;
  }, [stations.data, categories.data, t]);

  const liveStations = useMemo(
    () => (stations.data?.items ?? []).filter((station) => station.status === 'Live' && station.hasLiveStream),
    [stations.data],
  );

  return (
    <div className="bg-deep">
      <Seo title={t('list.title')} description={t('list.subtitle')} />
      <PageHero
        title={t('list.title')}
        subtitle={t('list.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.stations') }]}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('list.searchLabel')} tone="dark" className="md:max-w-xl" />
            <FilterSelect
              tone="dark"
              label={t('list.statusLabel')}
              value={status ?? ''}
              onValueChange={(value) => setFilter('status', value)}
              allLabel={t('common:fields.all')}
              options={STATION_STATUSES.map((value) => ({ value, label: t(`common:enums.stationStatus.${value}`) }))}
            />
          </div>
          <Tabs
            label={t('list.categoryLabel')}
            tone="dark"
            tabs={categoryTabs}
            value={filters.category}
            onChange={(id) => setFilter('category', id)}
            className="md:flex-wrap md:overflow-visible"
          />
        </div>
      </PageHero>

      <div className="container-page flex flex-col gap-14 pb-16 pt-4" aria-busy={stations.isFetching}>
        <QueryState
          query={stations}
          tone="dark"
          skeleton={<CardGridSkeleton tone="dark" count={12} />}
          isEmpty={(data) => data.items.length === 0}
          empty={<EmptyState tone="dark" title={t('list.empty')} description={hasFilters ? t('common:state.emptyFiltered') : undefined} />}
        >
          {() => (
            <>
              {liveStations.length > 0 && !hasFilters ? (
                <section className="flex flex-col gap-6">
                  <SectionHeading tone="dark" title={t('list.liveNow')} icon={<Radio aria-hidden="true" className="size-7 text-live" />} />
                  <StationGrid stations={liveStations} categoryNames={categoryNames} leading />
                </section>
              ) : null}
              {groups.map((group, index) => (
                <section key={group.id} className="flex flex-col gap-6">
                  <SectionHeading
                    tone="dark"
                    title={group.name}
                    subtitle={t('list.stationCount', { count: group.stations.length })}
                    // The picture of the category, when its editors gave it one. It decorates the name beside it.
                    icon={group.imageUrl ? <CategoryPicture url={group.imageUrl} /> : undefined}
                  />
                  <StationGrid stations={group.stations} leading={index === 0 && (liveStations.length === 0 || hasFilters)} />
                </section>
              ))}
            </>
          )}
        </QueryState>
      </div>
    </div>
  );
}
