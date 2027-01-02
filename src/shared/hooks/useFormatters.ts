import { useTranslation } from 'react-i18next';

import { findLanguage } from '@/i18n/languages';

export interface Formatters {
  date: (iso: string | null | undefined) => string;
  dateTime: (iso: string | null | undefined) => string;
  /** The time of day alone, in the visitor's own time zone. */
  time: (iso: string | null | undefined) => string;
  number: (value: number | null | undefined) => string;
  /** How long ago a moment was, in words ("5 minutes ago"); a moment more than a week back is given as its date. */
  ago: (iso: string | null | undefined) => string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function safeDate(iso: string | null | undefined): Date | null {
  if (!iso) {
    return null;
  }

  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Makes the formatter when it is first used: building one is the expensive part, and a page seldom needs them all. */
function lazy<T>(make: () => T): () => T {
  let made: T | undefined;

  return () => (made ??= make());
}

/**
 * The formatters of a locale, made once and shared. A page of cards asks for them once per card; made per card (four
 * `Intl` objects each time), they kept a phone busy for a noticeable moment on the home page.
 */
const formattersByLocale = new Map<string, Formatters>();

function formattersFor(locale: string): Formatters {
  const known = formattersByLocale.get(locale);

  if (known) {
    return known;
  }

  const dateFormat = lazy(() => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }));
  const dateTimeFormat = lazy(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }));
  const timeFormat = lazy(() => new Intl.DateTimeFormat(locale, { timeStyle: 'short' }));
  const numberFormat = lazy(() => new Intl.NumberFormat(locale));
  const agoFormat = lazy(() => new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }));

  const formatters: Formatters = {
    date: (iso) => {
      const date = safeDate(iso);
      return date ? dateFormat().format(date) : '';
    },
    dateTime: (iso) => {
      const date = safeDate(iso);
      return date ? dateTimeFormat().format(date) : '';
    },
    time: (iso) => {
      const date = safeDate(iso);
      return date ? timeFormat().format(date) : '';
    },
    number: (value) => (value === null || value === undefined ? '' : numberFormat().format(value)),
    ago: (iso) => {
      const date = safeDate(iso);

      if (!date) {
        return '';
      }

      // A clock that runs a little ahead of the server must not turn "just now" into "in 2 minutes".
      const elapsed = Math.max(0, Date.now() - date.getTime());

      if (elapsed < MINUTE) {
        return agoFormat().format(0, 'second');
      }

      if (elapsed < HOUR) {
        return agoFormat().format(-Math.floor(elapsed / MINUTE), 'minute');
      }

      if (elapsed < DAY) {
        return agoFormat().format(-Math.floor(elapsed / HOUR), 'hour');
      }

      return elapsed < 7 * DAY ? agoFormat().format(-Math.floor(elapsed / DAY), 'day') : dateFormat().format(date);
    },
  };

  formattersByLocale.set(locale, formatters);

  return formatters;
}

export function useFormatters(): Formatters {
  const { i18n } = useTranslation();

  return formattersFor(findLanguage(i18n.language).locale);
}
