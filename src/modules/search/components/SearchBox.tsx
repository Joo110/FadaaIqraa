import {
  BookOpenText,
  Clapperboard,
  Clock,
  Globe2,
  GraduationCap,
  MonitorPlay,
  Podcast,
  Radio,
  Search,
  Tag,
  TrendingUp,
  TvMinimal,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

import { useRecentSearches, useSearchSuggestions, useTrendingSearches } from '../hooks/useSearch';
import { MIN_SEARCH_LENGTH } from '../types/search.types';
import type { SearchSuggestion, SearchSuggestionKind } from '../types/search.types';

const KIND_ICONS: Readonly<Record<SearchSuggestionKind, LucideIcon>> = {
  Content: Clapperboard,
  Series: MonitorPlay,
  Podcast,
  Station: TvMinimal,
  Person: UserRound,
  Country: Globe2,
  Course: GraduationCap,
  Category: Tag,
  Broadcast: Radio,
};

/** Where a suggestion leads. A topic opens the catalogue narrowed to it, which is done by its identifier. */
export function suggestionPath(suggestion: Pick<SearchSuggestion, 'kind' | 'slug' | 'id'>): string {
  const slug = encodeURIComponent(suggestion.slug);

  switch (suggestion.kind) {
    case 'Series':
      return `/series/${slug}`;
    case 'Podcast':
      return `/podcasts/${slug}`;
    case 'Station':
      return `/stations/${slug}`;
    case 'Person':
      return `/scholars/${slug}`;
    case 'Country':
      return `/countries/${slug}`;
    case 'Course':
      return `/courses/${slug}`;
    case 'Category':
      return suggestion.id ? `/discover?section=${encodeURIComponent(suggestion.id)}` : '/discover';
    case 'Broadcast':
      return `/live/${slug}`;
    default:
      return `/content/${slug}`;
  }
}

type Option =
  | { key: string; kind: 'query'; term: string }
  | { key: string; kind: 'recent'; term: string }
  | { key: string; kind: 'trending'; term: string }
  | { key: string; kind: 'suggestion'; suggestion: SearchSuggestion };

export interface SearchBoxProps {
  /** The query that is being shown, if any: the box starts with it and follows it. */
  value: string;
  /** Runs a search. A suggestion that names a page opens that page instead. */
  onSearch: (query: string) => void;
  /** `header` is the compact box of the site header, `hero` the large one of the search page. */
  size?: 'header' | 'hero';
  className?: string;
}

/**
 * The search box with its list: what the visitor searched for lately and what is searched most while the box is
 * empty, and titles that match while they type. The list is a listbox the arrow keys walk through; Enter takes the
 * marked entry or, without one, searches for what was typed.
 */
export function SearchBox({ value, onSearch, size = 'header', className }: SearchBoxProps) {
  const { t } = useTranslation(['common', 'navigation']);
  const navigate = useNavigate();
  const inputId = useId();
  const listId = useId();
  const root = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const term = text.trim();
  const typing = term.length >= MIN_SEARCH_LENGTH;
  const suggestions = useSearchSuggestions(text, open);
  const trending = useTrendingSearches(open && !typing);
  const { recent, remember, clear } = useRecentSearches();

  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const close = (event: PointerEvent) => {
      if (root.current && event.target instanceof Node && !root.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', close);

    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const options = useMemo<Option[]>(() => {
    if (typing) {
      // Suggestions that were asked for an earlier text stay until the new ones arrive, unless they no longer fit.
      const fresh = suggestions.data ?? [];

      return [
        { key: 'query', kind: 'query', term },
        ...fresh.map((suggestion): Option => ({ key: `s:${suggestion.kind}:${suggestion.slug}`, kind: 'suggestion', suggestion })),
      ];
    }

    const known = new Set(recent.map((entry) => entry.toLocaleLowerCase()));

    return [
      ...recent.map((entry): Option => ({ key: `r:${entry}`, kind: 'recent', term: entry })),
      ...(trending.data ?? [])
        .filter((entry) => !known.has(entry.term.toLocaleLowerCase()))
        .map((entry): Option => ({ key: `t:${entry.term}`, kind: 'trending', term: entry.term })),
    ];
  }, [typing, term, suggestions.data, recent, trending.data]);

  useEffect(() => {
    setActive(-1);
  }, [term, open]);

  const run = (query: string) => {
    const cleaned = query.trim();

    setOpen(false);
    input.current?.blur();

    if (cleaned.length >= MIN_SEARCH_LENGTH) {
      remember(cleaned);
    }

    onSearch(cleaned);
  };

  const choose = (option: Option) => {
    if (option.kind === 'suggestion') {
      setOpen(false);
      input.current?.blur();
      void navigate(suggestionPath(option.suggestion));

      return;
    }

    setText(option.term);
    run(option.term);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const option = active >= 0 ? options[active] : undefined;

    if (option) {
      choose(option);
    } else {
      run(text);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();

      if (!open) {
        setOpen(true);

        return;
      }

      if (options.length === 0) {
        return;
      }

      const step = event.key === 'ArrowDown' ? 1 : -1;

      // One step past either end leaves the list, so Enter searches for what was typed again.
      setActive((current) => {
        const next = current + step;

        return next >= options.length ? -1 : next < -1 ? options.length - 1 : next;
      });
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const hero = size === 'hero';
  const shown = open && options.length > 0;
  const activeOption = active >= 0 ? options[active] : undefined;
  const indexed = options.map((option, index) => ({ option, index }));
  const groups = [
    { key: 'typed', label: null, options: indexed.filter(({ option }) => option.kind === 'query' || option.kind === 'suggestion') },
    { key: 'recent', label: t('common:search.recent'), options: indexed.filter(({ option }) => option.kind === 'recent') },
    { key: 'trending', label: t('common:search.trending'), options: indexed.filter(({ option }) => option.kind === 'trending') },
  ].filter((group) => group.options.length > 0);

  return (
    <form ref={root} role="search" onSubmit={handleSubmit} className={cn('relative', className)}>
      <label htmlFor={inputId} className="sr-only">
        {t('common:search.placeholder')}
      </label>
      <input
        ref={input}
        id={inputId}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && activeOption ? `${listId}-${active}` : undefined}
        autoComplete="off"
        enterKeyHint="search"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={t('common:search.placeholder')}
        className={cn(
          'bidi-auto w-full rounded-full border border-white/20 bg-white/10 text-base text-white placeholder:text-on-deep-muted focus:border-gold focus:outline-none focus:ring-3 focus:ring-gold/35',
          '[&::-webkit-search-cancel-button]:appearance-none',
          hero ? 'h-14 ps-5 pe-14 text-lg' : 'h-10 ps-4 pe-11',
        )}
      />
      <button
        type="submit"
        aria-label={t('navigation:main.search')}
        className={cn(
          'absolute top-1/2 inline-flex -translate-y-1/2 items-center justify-center rounded-full text-gold transition-colors hover:bg-white/15',
          hero ? 'end-2 size-10' : 'end-1 size-8',
        )}
      >
        <Search aria-hidden="true" className={hero ? 'size-6' : 'size-5'} />
      </button>

      <div
        className={cn(
          'absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-xl',
          !shown && 'hidden',
        )}
      >
        <div id={listId} role="listbox" aria-label={t('common:search.suggestions')} className="max-h-[70vh] overflow-y-auto py-2">
          {groups.map((group) => {
            const entries = group.options.map(({ option, index }) => {
              const selected = index === active;
              const Icon = option.kind === 'suggestion' ? KIND_ICONS[option.suggestion.kind] : option.kind === 'recent' ? Clock : option.kind === 'trending' ? TrendingUp : Search;

              return (
                <div
                  key={option.key}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected}
                  // The press must not take the focus from the box before the choice is made.
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                  className={cn('flex cursor-pointer items-center gap-3 px-4 py-2.5', selected ? 'bg-mist' : 'hover:bg-mist/60')}
                >
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
                  {option.kind === 'suggestion' ? (
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="bidi-auto truncate font-semibold">{option.suggestion.title}</span>
                      <span className="text-sm text-ink-muted">
                        {option.suggestion.kind === 'Content' && option.suggestion.contentType
                          ? t(`common:enums.contentType.${option.suggestion.contentType}`)
                          : t(`common:search.kinds.${option.suggestion.kind}`)}
                      </span>
                    </span>
                  ) : option.kind === 'query' ? (
                    <span className="bidi-auto min-w-0 flex-1 truncate">{t('common:search.searchFor', { query: option.term })}</span>
                  ) : (
                    <span className="bidi-auto min-w-0 flex-1 truncate">{option.term}</span>
                  )}
                </div>
              );
            });

            return group.label ? (
              <div key={group.key} role="group" aria-label={group.label}>
                <p aria-hidden="true" className="px-4 pt-2 pb-1 text-sm font-semibold text-ink-muted">
                  {group.label}
                </p>
                {entries}
              </div>
            ) : (
              entries
            );
          })}
        </div>
        {!typing && recent.length > 0 ? (
          <div className="flex justify-end border-t border-line px-3 py-2">
            <button
              type="button"
              onPointerDown={(event) => event.preventDefault()}
              onClick={clear}
              className="rounded-full px-3 py-1.5 text-sm font-semibold text-primary hover:bg-mist"
            >
              {t('common:search.clearRecent')}
            </button>
          </div>
        ) : null}
      </div>
    </form>
  );
}

/** The icon of a kind of search result, for headings of the results page. */
export const SEARCH_KIND_ICONS: Readonly<Record<SearchSuggestionKind | 'Question' | 'Episode' | 'Representative', LucideIcon>> = {
  ...KIND_ICONS,
  Question: BookOpenText,
  Episode: Podcast,
  Representative: UserRound,
};
