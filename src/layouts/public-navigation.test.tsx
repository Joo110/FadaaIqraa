import { act, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

function mainNavigation(): HTMLElement {
  return screen.getAllByRole('navigation', { name: 'التنقل الرئيسي' })[0] as HTMLElement;
}

describe('main menu of the site', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the places of the site in one row, with the groups as entries that open a panel', async () => {
    finishApiMock(mock);
    renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const navigation = mainNavigation();
    const entries = Array.from(navigation.querySelectorAll(':scope > div > div > ul > li')).map((entry) => entry.querySelector('a, button')?.textContent);

    expect(entries).toEqual(['الرئيسية', 'اكتشف', 'وثائقيات', 'القرآن', 'العلوم الإسلامية', 'البث المباشر', 'البودكاست', 'القنوات', 'حول العالم', 'مكتبتي']);
    expect(within(navigation).getByRole('link', { name: 'وثائقيات' })).toHaveAttribute('href', '/discover?type=Documentary');
    expect(within(navigation).getByRole('link', { name: 'القنوات' })).toHaveAttribute('href', '/stations');
    expect(within(navigation).getByRole('link', { name: 'البودكاست' })).toHaveAttribute('href', '/podcasts');
  });

  it('opens a panel on a press, closes it with Escape and gives the focus back to its entry', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const navigation = mainNavigation();
    const discover = within(navigation).getByRole('button', { name: 'اكتشف' });

    expect(discover).toHaveAttribute('aria-expanded', 'false');
    expect(within(navigation).queryByRole('list', { name: 'اكتشف' })).not.toBeInTheDocument();

    await user.click(discover);

    expect(discover).toHaveAttribute('aria-expanded', 'true');
    const panel = within(navigation).getByRole('list', { name: 'اكتشف' });
    const links = within(panel).getAllByRole('link');

    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/discover', '/watch', '/series', '/listen', '/events', '/children']);
    // Each page says in a line what it holds, and the one that is open is marked.
    expect(links[0]).toHaveTextContent('كل المحتوى');
    expect(links[0]).toHaveTextContent('تصفّح كل المحتوى حسب النوع والتصنيف واللغة');
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links[1]).not.toHaveAttribute('aria-current');

    links[1]?.focus();
    await user.keyboard('{Escape}');

    expect(discover).toHaveAttribute('aria-expanded', 'false');
    expect(discover).toHaveFocus();
    expect(within(navigation).queryByRole('list', { name: 'اكتشف' })).not.toBeInTheDocument();
  });

  it('keeps one panel open at a time and closes it when a page is chosen', async () => {
    finishApiMock(mock);
    const { user, router } = renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const navigation = mainNavigation();

    await user.click(within(navigation).getByRole('button', { name: 'اكتشف' }));
    await user.click(within(navigation).getByRole('button', { name: 'العلوم الإسلامية' }));

    expect(within(navigation).getByRole('button', { name: 'اكتشف' })).toHaveAttribute('aria-expanded', 'false');
    const panel = within(navigation).getByRole('list', { name: 'العلوم الإسلامية' });
    expect(within(panel).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/sunnah', '/academies', '/learn', '/library', '/questions']);

    await user.click(within(panel).getByRole('link', { name: /^المكتبة/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/library'));
    await waitFor(() => expect(within(mainNavigation()).getByRole('button', { name: 'العلوم الإسلامية' })).toHaveAttribute('aria-expanded', 'false'));
    // The group of the page that is open is marked in the row.
    await waitFor(() => expect(within(mainNavigation()).getByRole('button', { name: 'العلوم الإسلامية' })).toHaveClass('text-gold'));
  });

  it('marks documentaries, and not the discover group, while the documentaries are open', async () => {
    finishApiMock(mock);
    renderApp('/discover?type=Documentary');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const navigation = mainNavigation();

    expect(within(navigation).getByRole('link', { name: 'وثائقيات' })).toHaveAttribute('aria-current', 'page');
    expect(within(navigation).getByRole('button', { name: 'اكتشف' })).not.toHaveClass('text-gold');
  });

  it('offers the personal library with its lists', async () => {
    signInAs(mock, users.member);
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const navigation = mainNavigation();

    await user.click(within(navigation).getByRole('button', { name: 'مكتبتي' }));

    expect(
      within(within(navigation).getByRole('list', { name: 'مكتبتي' }))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '/account/library',
      '/account/favorites',
      '/account/watch-later',
      '/account/history',
      '/account/playlists',
      '/account/following',
      '/account/people',
      '/account/courses',
      '/account/questions',
    ]);
  });

  it('keeps countries, scholars and representatives together in one panel', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const navigation = mainNavigation();

    await user.click(within(navigation).getByRole('button', { name: 'حول العالم' }));

    const links = within(within(navigation).getByRole('list', { name: 'حول العالم' })).getAllByRole('link');

    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/countries', '/scholars', '/representatives']);
    expect(links[0]).toHaveTextContent('البلدان');
    expect(links[1]).toHaveTextContent('العلماء والمقدمون');
    expect(links[2]).toHaveTextContent('ممثلو فضاء إقرأ');
  });

  it('moves what does not fit behind “more” when the browser reports the widths, not while the page is being drawn', async () => {
    // The row is measured from the reports of a resize observer. Here the reports are held back until the test
    // hands them out; every entry is 120 wide and the row 700, so four entries and “more” is all that fits.
    const reports: Array<() => void> = [];

    class HeldReports {
      constructor(callback: ResizeObserverCallback) {
        reports.push(() => callback([], this as unknown as ResizeObserver));
      }

      observe(): void {}

      unobserve(): void {}

      disconnect(): void {}
    }

    vi.stubGlobal('ResizeObserver', HeldReports);

    const widths = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const width = this.dataset.key ? 120 : 0;

      return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: 0, width, height: 0, toJSON: () => ({}) };
    });
    const room = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(700);

    try {
      finishApiMock(mock);
      renderApp('/discover');

      await screen.findByRole('heading', { level: 1, name: 'اكتشف' });

      const shown = () => Array.from(mainNavigation().querySelectorAll(':scope > div > div > ul > li')).map((entry) => entry.querySelector('a, button')?.textContent);

      expect(shown()).toHaveLength(10);

      act(() => reports.forEach((report) => report()));

      expect(shown()).toEqual(['الرئيسية', 'اكتشف', 'العلوم الإسلامية', 'المزيد', 'مكتبتي']);

      // A wider row takes them back, in the same way.
      room.mockReturnValue(2000);
      act(() => reports.forEach((report) => report()));

      expect(shown()).toHaveLength(10);
    } finally {
      widths.mockRestore();
      room.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('gives a phone the four places under the thumb and the whole menu behind “more”', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    const bar = screen.getByRole('navigation', { name: 'تنقّل سريع' });

    expect(within(bar).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['الرئيسية', '/'],
      ['اكتشف', '/discover'],
      ['البث المباشر', '/live'],
      ['مكتبتي', '/account/library'],
    ]);
    expect(within(bar).getByRole('link', { name: 'اكتشف' })).toHaveAttribute('aria-current', 'page');

    const more = within(bar).getByRole('button', { name: 'المزيد' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await user.click(more);

    expect(more).toHaveAttribute('aria-expanded', 'true');
    const drawer = screen.getByRole('dialog', { name: 'التنقل الرئيسي', hidden: true });
    const groups = Array.from(drawer.querySelectorAll('nav section')).map((group) => group.getAttribute('aria-label'));

    expect(groups).toEqual(['اكتشف', 'العلوم الإسلامية', 'حول العالم', 'مكتبتي']);
    expect(within(drawer).getByRole('link', { name: 'المشاهدة لاحقاً', hidden: true })).toHaveAttribute('href', '/account/watch-later');
    expect(within(drawer).getByRole('link', { name: 'وثائقيات', hidden: true })).toHaveAttribute('href', '/discover?type=Documentary');
  });
});
