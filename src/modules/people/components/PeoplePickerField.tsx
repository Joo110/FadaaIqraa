import { Search, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { cn } from '@/shared/utils/cn';

import { useAdminPeople } from '../hooks/usePeople';
import type { PersonRef } from '../types/people.types';

import { PersonPhoto } from './PersonCard';

/** The most people one piece of content, series or podcast names; the API refuses more. */
export const MAX_PEOPLE = 20;

export interface PeoplePickerFieldProps {
  legend: string;
  hint?: string;
  error?: string;
  /** The people named so far, in the order they are shown to the public. */
  value: readonly PersonRef[];
  onChange: (value: PersonRef[]) => void;
  className?: string;
}

/**
 * The scholars and presenters a piece of content, a series or a podcast names. The profiles are looked up by name
 * while typing; the first one chosen is shown first on the public page.
 */
export function PeoplePickerField({ legend, hint, error, value, onChange, className }: PeoplePickerFieldProps) {
  const { t } = useTranslation(['admin', 'common']);
  const inputId = useId();
  const [text, setText] = useState('');
  const term = useDebouncedValue(text.trim(), 300);
  const searching = term.length >= 2;
  const found = useAdminPeople({ search: term, pageSize: 8 }, searching);
  const full = value.length >= MAX_PEOPLE;
  const chosenIds = new Set(value.map((person) => person.id));
  const results = searching ? (found.data?.items ?? []).filter((person) => !chosenIds.has(person.id)) : [];

  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-2', className)} aria-invalid={error ? true : undefined}>
      <legend className="text-base font-semibold text-ink">{legend}</legend>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={legend}>
          {value.map((person) => (
            <li key={person.id} className="inline-flex items-center gap-2 rounded-full border border-line bg-mist/60 py-1 pe-1.5 ps-1 text-sm font-semibold text-ink">
              <PersonPhoto photoUrl={person.photoUrl} type={person.type} className="w-7" sizes="28px" />
              <bdi>{person.name}</bdi>
              {person.isVerified ? <VerifiedMark label={t('common:badges.verified')} className="size-4" /> : null}
              {person.isPublished ? null : <span className="text-xs font-medium text-ink-muted">({t('people.unpublished')})</span>}
              <button
                type="button"
                aria-label={t('common:actions.removeNamed', { name: person.name })}
                className="grid size-7 place-items-center rounded-full text-ink-muted hover:bg-danger-soft hover:text-danger"
                onClick={() => onChange(value.filter((entry) => entry.id !== person.id))}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative sm:max-w-md">
        <label htmlFor={inputId} className="sr-only">
          {t('people.picker.search')}
        </label>
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-primary" />
        <input
          id={inputId}
          type="search"
          value={text}
          disabled={full}
          placeholder={full ? t('people.picker.full', { max: MAX_PEOPLE }) : t('people.picker.search')}
          onChange={(event) => setText(event.target.value)}
          // Enter belongs to the search here; it must not send the form the field sits in.
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
            }
          }}
          className="bidi-auto h-11 w-full rounded-xl border border-line bg-surface pe-3 ps-10 text-base text-ink placeholder:text-ink-muted/70 hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35 disabled:opacity-60"
        />
      </div>
      <div aria-live="polite">
        {searching && found.isPending ? <p className="text-sm text-ink-muted">{t('common:state.loading')}</p> : null}
        {searching && found.isError ? <p className="text-sm font-medium text-danger">{t('people.picker.failed')}</p> : null}
        {searching && found.isSuccess && results.length === 0 ? <p className="text-sm text-ink-muted">{t('people.picker.none')}</p> : null}
        {results.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:max-w-md" aria-label={t('people.picker.results')}>
            {results.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-3 py-2 text-start hover:bg-mist/60 focus-visible:bg-mist/60"
                  onClick={() => {
                    onChange([
                      ...value,
                      {
                        id: person.id,
                        slug: person.slug,
                        name: person.name,
                        nameAr: person.nameAr,
                        type: person.type,
                        photoUrl: person.photoUrl,
                        isVerified: person.isVerified,
                        isPublished: person.isPublished,
                      },
                    ]);
                    setText('');
                  }}
                >
                  <PersonPhoto photoUrl={person.photoUrl} type={person.type} className="w-9" sizes="36px" />
                  <span className="flex min-w-0 flex-col">
                    <span className="flex items-center gap-1.5 truncate text-base font-semibold text-ink">
                      <bdi>{person.name}</bdi>
                      {person.isVerified ? <VerifiedMark label={t('common:badges.verified')} className="size-4" /> : null}
                    </span>
                    <span className="truncate text-sm text-ink-muted">
                      {t(`common:enums.personType.${person.type}`)}
                      {person.isPublished ? '' : ` · ${t('people.unpublished')}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
