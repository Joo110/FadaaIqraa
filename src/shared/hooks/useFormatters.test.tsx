import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n/config';
import { findLanguage } from '@/i18n/languages';

import { useFormatters } from './useFormatters';

describe('formatters of dates and numbers', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await i18n.changeLanguage('ar');
  });

  it('are made once for a language and shared by everything that asks for them', () => {
    const first = renderHook(() => useFormatters());
    const second = renderHook(() => useFormatters());

    expect(second.result.current).toBe(first.result.current);

    first.rerender();
    expect(first.result.current).toBe(second.result.current);
  });

  it('make a formatter of the browser only when it is first used, and only once', () => {
    const numbers = vi.spyOn(Intl, 'NumberFormat');
    const dates = vi.spyOn(Intl, 'DateTimeFormat');
    const { result } = renderHook(() => useFormatters());
    const madeNumbers = numbers.mock.calls.length;
    const madeDates = dates.mock.calls.length;

    // Asking for the formatters costs nothing more, however many cards ask.
    renderHook(() => useFormatters());
    renderHook(() => useFormatters());
    expect(numbers.mock.calls.length).toBe(madeNumbers);
    expect(dates.mock.calls.length).toBe(madeDates);

    result.current.number(1200);
    result.current.number(7);
    result.current.date('2026-12-01T10:00:00Z');
    result.current.date('2026-12-02T10:00:00Z');

    expect(numbers.mock.calls.length).toBeLessThanOrEqual(madeNumbers + 1);
    expect(dates.mock.calls.length).toBeLessThanOrEqual(madeDates + 1);
  });

  it('follow the language of the interface and leave out what is not a date or a number', async () => {
    const { result, rerender } = renderHook(() => useFormatters());
    const arabic = result.current;
    const locale = findLanguage('ar').locale;

    expect(arabic.number(1200)).toBe(new Intl.NumberFormat(locale).format(1200));
    expect(arabic.date('2026-12-01T10:00:00Z')).toBe(new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date('2026-12-01T10:00:00Z')));
    expect(arabic.date('2026-12-01T10:00:00Z')).toContain('ديسمبر');
    expect(arabic.date(null)).toBe('');
    expect(arabic.dateTime('not a date')).toBe('');
    expect(arabic.time(undefined)).toBe('');
    expect(arabic.number(null)).toBe('');

    await i18n.changeLanguage('en');
    rerender();

    expect(result.current).not.toBe(arabic);
    expect(result.current.date('2026-12-01T10:00:00Z')).toBe(new Intl.DateTimeFormat(findLanguage('en').locale, { dateStyle: 'long' }).format(new Date('2026-12-01T10:00:00Z')));
    expect(result.current.date('2026-12-01T10:00:00Z')).toContain('December');
  });
});
