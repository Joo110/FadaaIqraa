import { useMemo } from 'react';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { SelectField } from '@/shared/ui';
import type { SelectFieldProps } from '@/shared/ui/FormControls';

import { useCountries, useCountryNames } from '../hooks/useCountries';

export interface CountrySelectProps extends Omit<SelectFieldProps, 'options' | 'placeholder'> {
  /** The text of the empty choice. Leave it out for a field that must have a country. */
  emptyLabel?: string;
  /** Only these codes can be chosen (the countries a representative is assigned to). */
  only?: readonly string[];
  ref?: Ref<HTMLSelectElement>;
}

/**
 * A list of the countries of the platform, by name in the language of the interface. The value is the two-letter
 * code. A value that is not on the list (a country that was hidden later) stays selectable so that saving a form
 * does not silently drop it.
 */
export function CountrySelect({ emptyLabel, only, value, defaultValue, ...rest }: CountrySelectProps) {
  const { i18n } = useTranslation();
  const countries = useCountries();
  const names = useCountryNames();
  const current = typeof value === 'string' ? value : typeof defaultValue === 'string' ? defaultValue : '';

  const options = useMemo(() => {
    const allowed = only ? new Set(only.map((code) => code.toUpperCase())) : null;
    const collator = new Intl.Collator(i18n.language, { sensitivity: 'base' });

    const listed = (countries.data ?? [])
      .filter((country) => !allowed || allowed.has(country.code))
      .map((country) => ({ value: country.code, label: names.label(country) }))
      .sort((left, right) => collator.compare(left.label, right.label));

    if (current && !listed.some((option) => option.value === current)) {
      listed.unshift({ value: current, label: current });
    }

    return listed;
  }, [countries.data, names, only, current, i18n.language]);

  return <SelectField {...rest} value={value} defaultValue={defaultValue} options={options} placeholder={emptyLabel} />;
}
