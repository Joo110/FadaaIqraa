import { MapPin } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, LinkButton } from '@/shared/ui';

import { useCountries, useCountryNames } from '../hooks/useCountries';
import { usePreferredCountry } from '../hooks/usePreferredCountry';

import { CountryFlag } from './CountryFlag';

/**
 * The visitor's own country: the one they chose, a suggestion read from the browser's language settings, or a list
 * to choose from. Choosing is always the visitor's act; nothing is looked up about them.
 */
export function PreferredCountryBar() {
  const { t, i18n } = useTranslation('directory');
  const preferred = usePreferredCountry();
  const countries = useCountries();
  const names = useCountryNames();
  const selectId = useId();
  const { country, suggestion } = preferred;

  const options = [...(countries.data ?? [])]
    .map((entry) => ({ value: entry.code, label: names.label(entry) }))
    .sort((left, right) => left.label.localeCompare(right.label, i18n.language, { sensitivity: 'base' }));

  return (
    <section aria-label={t('countries.mine.label')} className="flex flex-col gap-4 rounded-2xl border border-gold/30 bg-deep-raised p-4 sm:flex-row sm:items-center sm:p-5">
      <MapPin aria-hidden="true" className="size-7 shrink-0 text-gold max-sm:hidden" />
      {country ? (
        <>
          <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-lg text-white">
            <span className="text-on-deep-muted">{t('countries.mine.label')}</span>
            <span className="inline-flex items-center gap-2 font-bold">
              <CountryFlag code={country.code} eager />
              <bdi>{names.label(country)}</bdi>
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <LinkButton to={`/countries/${country.slug}`} variant="gold" size="sm">
              {t('countries.mine.open')}
            </LinkButton>
            <Button variant="ghostLight" size="sm" onClick={() => preferred.choose(null)}>
              {t('countries.mine.forget')}
            </Button>
          </div>
        </>
      ) : suggestion ? (
        <>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2 text-lg font-bold text-white">
              <CountryFlag code={suggestion.code} eager />
              {t('countries.mine.suggest', { country: names.label(suggestion) })}
            </p>
            <p className="text-sm text-on-deep-muted">{t('countries.mine.suggestHint')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="gold" size="sm" onClick={() => preferred.choose(suggestion.code)}>
              {t('countries.mine.accept')}
            </Button>
            <Button variant="ghostLight" size="sm" onClick={preferred.dismissSuggestion}>
              {t('countries.mine.decline')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor={selectId} className="text-lg font-bold text-white">
              {t('countries.mine.choose')}
            </label>
            <p className="text-sm text-on-deep-muted">{t('countries.mine.chooseHint')}</p>
          </div>
          <select
            id={selectId}
            value=""
            onChange={(event) => preferred.choose(event.target.value || null)}
            className="h-11 w-full rounded-full border border-white/20 bg-deep px-4 pe-9 text-base text-white focus:outline-none focus:ring-3 focus:ring-gold/35 sm:w-64"
          >
            <option value="">{t('countries.mine.choose')}</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      )}
    </section>
  );
}
