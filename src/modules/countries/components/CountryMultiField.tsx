import { X } from 'lucide-react';
import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/shared/utils/cn';

import { useCountries, useCountryNames } from '../hooks/useCountries';

import { CountryFlag } from './CountryFlag';

export interface CountryMultiFieldProps {
  legend: string;
  hint?: string;
  error?: string;
  /** The text of the list that adds a country. */
  addLabel: string;
  /** Two-letter codes, in the order they were chosen. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** A code that is always part of the list and cannot be removed (the home country of a representative). */
  fixed?: string;
  max?: number;
  className?: string;
}

/**
 * Several countries: the chosen ones as chips that can be removed, and a list that adds one more. The list of all
 * countries is long, so ticking boxes would not do here.
 */
export function CountryMultiField({ legend, hint, error, addLabel, value, onChange, fixed, max, className }: CountryMultiFieldProps) {
  const { t, i18n } = useTranslation();
  const countries = useCountries();
  const names = useCountryNames();
  const selectId = useId();
  const locked = fixed?.toUpperCase();
  const chosen = useMemo(() => {
    const codes = value.map((code) => code.toUpperCase());

    return locked && !codes.includes(locked) ? [locked, ...codes] : codes;
  }, [value, locked]);

  const options = useMemo(() => {
    const collator = new Intl.Collator(i18n.language, { sensitivity: 'base' });

    return (countries.data ?? [])
      .filter((country) => !chosen.includes(country.code))
      .map((country) => ({ value: country.code, label: names.label(country) }))
      .sort((left, right) => collator.compare(left.label, right.label));
  }, [countries.data, names, chosen, i18n.language]);

  const full = max !== undefined && chosen.length >= max;

  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-2', className)} aria-invalid={error ? true : undefined}>
      <legend className="text-base font-semibold text-ink">{legend}</legend>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
      {chosen.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={legend}>
          {chosen.map((code) => (
            <li key={code} className="inline-flex items-center gap-2 rounded-full border border-line bg-mist/60 py-1 pe-1.5 ps-3 text-sm font-semibold text-ink">
              <CountryFlag code={code} className="w-5" />
              <bdi>{names.nameOf(code)}</bdi>
              {code === locked ? (
                <span className="pe-1.5" />
              ) : (
                <button
                  type="button"
                  aria-label={t('actions.removeNamed', { name: names.nameOf(code) })}
                  className="grid size-7 place-items-center rounded-full text-ink-muted hover:bg-danger-soft hover:text-danger"
                  onClick={() => onChange(chosen.filter((entry) => entry !== code))}
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <label htmlFor={selectId} className="sr-only">
        {addLabel}
      </label>
      <select
        id={selectId}
        value=""
        disabled={full || options.length === 0}
        onChange={(event) => {
          if (event.target.value) {
            onChange([...chosen, event.target.value]);
          }
        }}
        className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35 disabled:opacity-60 sm:max-w-sm"
      >
        <option value="">{addLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
