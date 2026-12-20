import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApiMock, finishApiMock, ok, publicSettingsFor, renderApp, requestLanguage, serverLanguages } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

import { APP_LANGUAGES } from './languages';

describe('language selector', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mockPublicStations(mock);
    finishApiMock(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('offers all thirty languages with their native names', async () => {
    const { user } = renderApp('/stations');

    await user.click((await screen.findAllByRole('button', { name: 'اللغة: العربية' }))[0] as HTMLElement);

    const panel = screen.getByRole('dialog', { name: 'اختر لغة الواجهة' });
    const options = within(panel).getAllByRole('button');

    expect(options).toHaveLength(30);
    expect(options.map((option) => option.getAttribute('lang'))).toEqual(APP_LANGUAGES.map((language) => language.code));
    expect(within(panel).getByRole('button', { name: /العربية/, pressed: true })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Türkçe/ })).toHaveAttribute('dir', 'ltr');
    expect(within(panel).getByRole('button', { name: /اردو/ })).toHaveAttribute('dir', 'rtl');
  });

  it('says plainly which languages are drafts or not translated yet', async () => {
    const { user } = renderApp('/stations');

    await user.click((await screen.findAllByRole('button', { name: 'اللغة: العربية' }))[0] as HTMLElement);

    const panel = screen.getByRole('dialog', { name: 'اختر لغة الواجهة' });

    for (const language of APP_LANGUAGES) {
      const option = panel.querySelector(`button[lang="${language.code}"]`) as HTMLElement;

      expect(within(option).queryByText('لم تُترجم الواجهة إلى هذه اللغة بعد') !== null, language.code).toBe(language.publicCoverage === 'none');
      expect(within(option).queryByText('ترجمة جزئية') !== null, language.code).toBe(language.publicCoverage === 'partial');
      expect(within(option).queryByRole('img', { name: 'ترجمة أولية' }) !== null, language.code).toBe(
        language.status === 'machine-draft' && language.publicCoverage !== 'none',
      );
    }

    expect(within(panel).getByText('ترجمة هذه اللغة أولية وتنتظر المراجعة اللغوية.')).toBeInTheDocument();
  });

  it('switches the whole interface to English, left to right, and remembers it', async () => {
    const { user } = renderApp('/stations');

    expect(await screen.findByRole('heading', { level: 1, name: 'محطات فضاء إقرأ' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ })).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'اللغة: العربية' })[0] as HTMLElement);
    await user.click(within(screen.getByRole('dialog', { name: 'اختر لغة الواجهة' })).getByRole('button', { name: /English/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'FADAA IQRAA stations' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('link', { name: /Iqraa Quran Kareem/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Priority Stations' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All categories' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'محطات فضاء إقرأ' })).not.toBeInTheDocument();
    expect(window.localStorage.getItem('fadaa-iqraa.language')).toBe('en');
    expect(screen.getAllByRole('button', { name: 'Language: English' }).length).toBeGreaterThan(0);
  });

  it('asks the API again in the new language and shows what it answers', async () => {
    const { user } = renderApp('/stations');

    await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ });
    const languagesAsked = () => mock.history.get.filter((entry) => entry.url === '/stations').map((entry) => requestLanguage(entry));
    expect(new Set(languagesAsked())).toEqual(new Set(['ar']));

    await user.click(screen.getAllByRole('button', { name: 'اللغة: العربية' })[0] as HTMLElement);
    await user.click(within(screen.getByRole('dialog', { name: 'اختر لغة الواجهة' })).getByRole('button', { name: /Français/ }));

    // French exists for one station and one category; the rest comes back in the fallback language of the API.
    expect(await screen.findByRole('link', { name: /Iqraa Saint Coran/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Chaînes prioritaires' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Iqraa History/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /إقرأ للقرآن الكريم/ })).not.toBeInTheDocument();
    expect(languagesAsked().at(-1)).toBe('fr');
    expect(mock.history.get.filter((entry) => entry.url === '/settings').map((entry) => requestLanguage(entry))).toContain('fr');
  });

  it('keeps what was typed in a field while the language changes', async () => {
    const { user } = renderApp('/stations');

    await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ });
    const search = screen.getByLabelText('ابحث عن محطة');
    await user.type(search, 'quran');
    await waitFor(() => expect(screen.queryByRole('link', { name: /إقرأ للتاريخ/ })).not.toBeInTheDocument());

    await user.click(screen.getAllByRole('button', { name: 'اللغة: العربية' })[0] as HTMLElement);
    await user.click(within(screen.getByRole('dialog', { name: 'اختر لغة الواجهة' })).getByRole('button', { name: /English/ }));

    expect(await screen.findByRole('link', { name: /Iqraa Quran Kareem/ })).toBeInTheDocument();
    expect(search).toHaveValue('quran');
    expect(screen.queryByRole('link', { name: /Iqraa History/ })).not.toBeInTheDocument();
  });

  it('offers a language an administrator added on the server and lays the page out in its direction', async () => {
    const hebrew = { id: 'lang-he', code: 'he', name: 'Hebrew', nativeName: 'עברית', isRightToLeft: true, isActive: true, isDefault: false, displayOrder: 31 };

    mock.restore();
    mock = createApiMock();
    mock.onGet('/settings').reply((config) => [200, ok(publicSettingsFor(requestLanguage(config), [...serverLanguages, hebrew]))]);
    mockPublicStations(mock);
    finishApiMock(mock);

    const { user } = renderApp('/stations');
    await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ });

    await user.click(screen.getAllByRole('button', { name: 'اللغة: العربية' })[0] as HTMLElement);
    const panel = screen.getByRole('dialog', { name: 'اختر لغة الواجهة' });
    expect(within(panel).getAllByRole('button')).toHaveLength(31);

    const option = within(panel).getByRole('button', { name: /עברית/ });
    expect(option).toHaveAttribute('dir', 'rtl');
    expect(within(option).getByText('لم تُترجم الواجهة إلى هذه اللغة بعد')).toBeInTheDocument();
    await user.click(option);

    await waitFor(() => expect(document.documentElement).toHaveAttribute('lang', 'he'));
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement).toHaveAttribute('data-script', 'Hebr');
    // The interface has no Hebrew texts yet, so it reads in its fallback language; nothing shows a raw key.
    expect(await screen.findByRole('heading', { level: 1, name: 'FADAA IQRAA stations' })).toBeInTheDocument();
    expect(screen.queryByText(/^[a-z]+(\.[a-zA-Z]+)+$/)).not.toBeInTheDocument();
    expect(mock.history.get.filter((entry) => entry.url === '/stations').map((entry) => requestLanguage(entry)).at(-1)).toBe('he');
    expect(window.localStorage.getItem('fadaa-iqraa.language')).toBe('he');
  });

  it('keeps the page right to left for another right-to-left language', async () => {
    const { user } = renderApp('/stations');

    await user.click((await screen.findAllByRole('button', { name: 'اللغة: العربية' }))[0] as HTMLElement);
    await user.click(within(screen.getByRole('dialog', { name: 'اختر لغة الواجهة' })).getByRole('button', { name: /فارسی/ }));

    await waitFor(() => expect(document.documentElement).toHaveAttribute('lang', 'fa'));
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ })).toBeInTheDocument();
  });
});
