import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { findLanguage } from '@/i18n/languages';

export interface Formatters {
  date: (iso: string | null | undefined) => string;
  dateTime: (iso: string | null | undefined) => string;
  /** The time of day alone, in the visitor's own time zone. */
  time: (iso: string | null | undefined) => string;
  number: (value: number | null | undefined) => string;
}

function safeDate(iso: string | null | undefined): Date | null {
  if (!iso) {
    return null;
  }

  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function useFormatters(): Formatters {
  const { i18n } = useTranslation();
  const locale = findLanguage(i18n.language).locale;

  return useMemo(() => {
    const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });
    const dateTimeFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
    const timeFormat = new Intl.DateTimeFormat(locale, { timeStyle: 'short' });
    const numberFormat = new Intl.NumberFormat(locale);

    return {
      date: (iso) => {
        const date = safeDate(iso);
        return date ? dateFormat.format(date) : '';
      },
      dateTime: (iso) => {
        const date = safeDate(iso);
        return date ? dateTimeFormat.format(date) : '';
      },
      time: (iso) => {
        const date = safeDate(iso);
        return date ? timeFormat.format(date) : '';
      },
      number: (value) => (value === null || value === undefined ? '' : numberFormat.format(value)),
    };
  }, [locale]);
}
