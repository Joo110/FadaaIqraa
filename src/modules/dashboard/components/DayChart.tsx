import { useTranslation } from 'react-i18next';

import { useFormatters } from '@/shared/hooks/useFormatters';

import type { DayCount } from '../types/analytics.types';

/** A day as the API names it (`2026-03-09`), at noon so that no time zone moves it to its neighbour. */
function dayIso(day: string): string {
  return `${day}T12:00:00Z`;
}

/**
 * One bar per day, drawn in the reading direction of the page. The figures themselves are in the table below the
 * bars, which is what a screen reader reads; the bars carry a single sentence with the total and the highest day.
 */
export function DayChart({ title, days }: { title: string; days: DayCount[] }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const peak = days.reduce<DayCount | null>((highest, day) => (highest === null || day.count > highest.count ? day : highest), null);
  const max = peak?.count ?? 0;

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-lg font-bold text-primary">{title}</span>
        <span className="text-base font-bold text-ink">{format.number(total)}</span>
      </figcaption>
      {max === 0 || peak === null ? (
        <p className="rounded-xl bg-mist px-4 py-6 text-center text-base text-ink-muted">{t('analytics.charts.none')}</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={t('analytics.charts.summary', { total: format.number(total), peak: format.number(peak.count), day: format.date(dayIso(peak.day)) })}
            className="flex h-44 items-end gap-px rounded-xl bg-mist px-2 pt-3"
          >
            {days.map((day) => (
              <span
                key={day.day}
                title={`${format.date(dayIso(day.day))}: ${format.number(day.count)}`}
                className="min-w-px flex-1 rounded-t-sm bg-primary"
                style={{ height: day.count === 0 ? '1px' : `${Math.max(2, Math.round((day.count / max) * 100))}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between gap-3 text-sm font-medium text-ink-muted">
            <span>{format.date(dayIso(days[0].day))}</span>
            <span>{format.date(dayIso(days[days.length - 1].day))}</span>
          </div>
          <details className="text-base">
            <summary className="cursor-pointer font-semibold text-primary">{t('analytics.charts.table')}</summary>
            {/* A list of days that scrolls must be reachable with the keyboard, which scrolls what has the focus. */}
            <div role="region" aria-label={title} tabIndex={0} className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-gold">
              <table className="w-full text-start">
                <caption className="sr-only">{title}</caption>
                <thead className="sticky top-0 bg-surface">
                  <tr>
                    <th scope="col" className="px-4 py-2 text-start font-bold text-ink">
                      {t('analytics.charts.day')}
                    </th>
                    <th scope="col" className="px-4 py-2 text-end font-bold text-ink">
                      {t('analytics.charts.count')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.day} className="border-t border-line">
                      <td className="px-4 py-1.5 text-ink-muted">{format.date(dayIso(day.day))}</td>
                      <td className="px-4 py-1.5 text-end font-semibold text-ink">{format.number(day.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </figure>
  );
}
