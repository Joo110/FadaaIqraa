import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useFormatters } from '@/shared/hooks/useFormatters';
import { SearchInput, SectionHeading } from '@/shared/ui';
import { searchWords } from '@/shared/utils/highlight';

import { SURAHS } from '../data/surahs';
import type { SurahCount } from '../hooks/useHubs';

/** From this many surahs on, a field to find one by name or number is worth its place. */
const SEARCH_FROM = 12;

/**
 * A name as it is compared: folded like the search of the site and without spaces, so that "anaam" finds
 * "Al-An'aam" and a name typed without its marks finds the name that has them.
 */
function fold(text: string): string {
  return searchWords(text).join('');
}

/**
 * The surahs that have published items, in the order of the mushaf. Each leads to the page that lists what the
 * platform has about it. A surah nothing was tagged with is not listed, so no link leads to an empty page.
 */
export function SurahBrowser({ counts }: { counts: readonly SurahCount[] }) {
  const { t } = useTranslation('hubs');
  const format = useFormatters();
  const [search, setSearch] = useState('');

  const listed = useMemo(() => {
    const byNumber = new Map(counts.map((entry) => [entry.number, entry.count]));

    return SURAHS.filter((surah) => (byNumber.get(surah.number) ?? 0) > 0).map((surah) => ({ ...surah, count: byNumber.get(surah.number) ?? 0 }));
  }, [counts]);

  const term = fold(search);
  const shown = term ? listed.filter((surah) => String(surah.number) === term || fold(surah.arabic).includes(term) || fold(surah.latin).includes(term)) : listed;

  if (listed.length === 0) {
    return null;
  }

  return (
    <section aria-label={t('surahs.title')} className="flex flex-col gap-5">
      <SectionHeading tone="dark" title={t('surahs.title')} subtitle={t('surahs.hint')} />
      {listed.length >= SEARCH_FROM ? <SearchInput tone="dark" value={search} onSearch={setSearch} label={t('surahs.search')} className="max-w-sm" /> : null}
      {shown.length === 0 ? (
        <p className="text-base text-on-deep-muted">{t('surahs.none')}</p>
      ) : (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {shown.map((surah) => (
            <li key={surah.number}>
              <Link
                to={`/quran/surah/${surah.number}`}
                className="flex h-full items-center gap-3 rounded-2xl border border-gold/25 bg-deep-raised p-3 text-white transition-colors hover:border-gold/70"
              >
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/50 text-sm font-bold text-gold">
                  {format.number(surah.number)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span lang="ar" dir="rtl" className="truncate text-lg font-bold">
                    {surah.arabic}
                  </span>
                  <span lang="en" dir="ltr" className="truncate text-sm text-on-deep-muted">
                    {surah.latin}
                  </span>
                  <span className="text-xs font-semibold text-gold">{t('surahs.count', { formatted: format.number(surah.count) })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
