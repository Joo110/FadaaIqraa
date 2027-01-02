import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, fail, finishApiMock, ok, renderApp, signInAs, users } from '@/test/harness';

import type { Analytics, AnalyticsQuery, DayCount } from './types/analytics.types';

const A = arAdmin.analytics;
const DAY_MS = 24 * 60 * 60 * 1000;

const analyst = { ...users.stationViewer, fullName: 'قارئ التقارير', permissions: [PERMISSIONS.dashboardView] };
const editor = { ...users.stationViewer, fullName: 'محرر بلا تقارير', permissions: [PERMISSIONS.contentView] };

function utcDay(offset = 0): string {
  return new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);
}

function days(from: string, to: string, counts: Record<string, number> = {}): DayCount[] {
  const list: DayCount[] = [];

  for (let time = Date.parse(`${from}T00:00:00Z`); time <= Date.parse(`${to}T00:00:00Z`); time += DAY_MS) {
    const day = new Date(time).toISOString().slice(0, 10);

    list.push({ day, count: counts[day] ?? 0 });
  }

  return list;
}

function report(query: AnalyticsQuery, overrides: Partial<Analytics> = {}): Analytics {
  const to = query.to ?? utcDay();
  const from = query.from ?? utcDay(-29);

  return {
    from,
    to,
    totals: {
      members: 1250,
      activeMembers: 310,
      newMembers: 42,
      videos: 180,
      documentaries: 24,
      channels: 37,
      series: 12,
      podcasts: 5,
      views: 98000,
      viewsInPeriod: 4300,
      watchSeconds: 90000,
      liveNow: 1,
      liveViewers: 64,
    },
    viewsByDay: days(from, to, { [to]: 700, [from]: 120 }),
    registrationsByDay: days(from, to),
    topContent: [
      { id: 'c1', title: 'تفسير سورة الكهف', slug: 'tafsir-al-kahf', type: 'Video', status: 'Published', stationId: 's1', stationName: 'إقرأ للقرآن الكريم', views: 900, watchSeconds: 5400 },
      { id: 'c2', title: 'رحلة الحج', slug: 'hajj-journey', type: 'Documentary', status: 'Published', stationId: 's2', stationName: 'إقرأ الوثائقية', views: 300, watchSeconds: 0 },
    ],
    topStations: [{ id: 's1', name: 'إقرأ للقرآن الكريم', slug: 'quran-kareem', followers: 820, views: 2100 }],
    countries: [{ code: 'EG', views: 1500, items: 40, members: 210 }],
    languages: [{ code: 'ar', views: 3900, items: 150, members: 900 }],
    media: { ready: 140, processing: 2, failed: 1, openUploads: 0, waitingJobs: 3, failedJobs: 0 },
    applications: { pending: 4, underReview: 1, approved: 9, rejected: 2, suspended: 0, newInPeriod: 3 },
    generatedAt: '2026-12-31T10:00:00Z',
    ...overrides,
  };
}

function mockReports(mock: MockAdapter, overrides: Partial<Analytics> = {}): AnalyticsQuery[] {
  const asked: AnalyticsQuery[] = [];

  mock.onGet('/admin/dashboard/analytics').reply((config) => {
    const query = (config.params ?? {}) as AnalyticsQuery;

    asked.push({ ...query });

    return [200, ok(report(query, overrides))];
  });

  return asked;
}

function cardOf(title: string): HTMLElement {
  return screen.getByRole('heading', { level: 3, name: title }).closest('a, div.flex.h-full') as HTMLElement;
}

describe('reports of the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows the figures of the last 30 days without asking for dates', async () => {
    signInAs(mock, analyst);
    const asked = mockReports(mock);
    finishApiMock(mock);
    renderApp('/admin/analytics');

    expect(await screen.findByRole('heading', { level: 1, name: arAdmin.nav.analytics })).toBeInTheDocument();
    await screen.findByRole('heading', { level: 3, name: A.members.title });

    expect(asked).toEqual([{}]);
    expect(screen.getByRole('button', { name: A.period.month })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: A.period.week })).toHaveAttribute('aria-pressed', 'false');

    const members = within(cardOf(A.members.title));

    expect(members.getByText('1,250')).toBeInTheDocument();
    expect(members.getByText(A.members.active).nextElementSibling).toHaveTextContent('310');
    expect(members.getByText(A.members.new).nextElementSibling).toHaveTextContent('42');

    const views = within(cardOf(A.views.title));

    expect(views.getByText('4,300')).toBeInTheDocument();
    expect(views.getByText(A.views.allTime).nextElementSibling).toHaveTextContent('98,000');

    // 90,000 seconds are 25 hours; the sentence below says what is in the figure and what is not.
    const watch = within(cardOf(A.watch.title));

    expect(watch.getByText(/25/)).toBeInTheDocument();
    expect(watch.getByText(A.watch.hint)).toBeInTheDocument();

    const live = within(cardOf(A.live.title));

    expect(live.getByText('64')).toBeInTheDocument();
    expect(live.getByText(A.live.onAir).nextElementSibling).toHaveTextContent('1');
  });

  it('draws a day chart whose sentence names the total and the highest day, with the numbers in a table', async () => {
    signInAs(mock, analyst);
    mockReports(mock);
    finishApiMock(mock);
    const { user } = renderApp('/admin/analytics');

    const figure = (await screen.findAllByText(A.charts.views))[0].closest('figure') as HTMLElement;
    const chart = within(figure).getByRole('img');

    expect(chart).toHaveAccessibleName(/820/);
    expect(chart).toHaveAccessibleName(/700/);
    expect(chart.children).toHaveLength(30);

    await user.click(within(figure).getByText(A.charts.table));

    const rows = within(within(figure).getByRole('table')).getAllByRole('row');

    expect(rows).toHaveLength(31);
    expect(within(rows[30]).getByText('700')).toBeInTheDocument();

    // A period in which nothing was counted says so instead of drawing an empty frame.
    const registrations = screen.getAllByText(A.charts.registrations)[0].closest('figure') as HTMLElement;

    expect(within(registrations).getByText(A.charts.none)).toBeInTheDocument();
    expect(within(registrations).queryByRole('img')).not.toBeInTheDocument();
  });

  it('lists what was watched most, the channels, the countries and the languages', async () => {
    signInAs(mock, { ...analyst, permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView] });
    mockReports(mock);
    finishApiMock(mock);
    renderApp('/admin/analytics');

    const content = within(await screen.findByRole('table', { name: A.top.content }));

    expect(content.getByRole('link', { name: 'تفسير سورة الكهف' })).toHaveAttribute('href', '/admin/content/c1');
    expect(content.getByText('900')).toBeInTheDocument();
    expect(content.getByText(arCommon.enums.contentType.Documentary)).toBeInTheDocument();
    // An item nobody played in the platform's player has no watch time to show.
    expect(content.getByText('—')).toBeInTheDocument();

    const channels = within(screen.getByRole('table', { name: A.top.channels }));

    expect(channels.getByRole('link', { name: 'إقرأ للقرآن الكريم' })).toHaveAttribute('href', '/stations/quran-kareem');
    expect(channels.getByText('820')).toBeInTheDocument();

    const countries = within(screen.getByRole('table', { name: A.countries.title }));

    expect(countries.getByText('مصر')).toBeInTheDocument();
    expect(countries.getByText('1,500')).toBeInTheDocument();

    const languages = within(screen.getByRole('table', { name: A.languages.title }));

    expect(languages.getByText('العربية')).toBeInTheDocument();
    expect(languages.getByText('3,900')).toBeInTheDocument();

    const media = within(screen.getByRole('heading', { level: 2, name: A.media.title }).closest('section') as HTMLElement);

    expect(media.getByText(A.media.ready).nextElementSibling).toHaveTextContent('140');
    expect(media.getByText(A.media.failed).nextElementSibling).toHaveTextContent('1');

    const applications = within(screen.getByRole('heading', { level: 2, name: A.applications.title }).closest('section') as HTMLElement);

    expect(applications.getByText(A.applications.new).nextElementSibling).toHaveTextContent('3');
    expect(applications.getByText(arAdmin.representatives.applicationStatus.Approved).nextElementSibling).toHaveTextContent('9');
  });

  it('asks for the days of a preset and keeps the choice in the address', async () => {
    signInAs(mock, analyst);
    const asked = mockReports(mock);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/analytics');

    await screen.findByRole('heading', { level: 3, name: A.members.title });
    await user.click(screen.getByRole('button', { name: A.period.week }));

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).toEqual({ from: utcDay(-6), to: utcDay() });
    expect(router.state.location.search).toBe('?days=7');
    expect(screen.getByRole('button', { name: A.period.week })).toHaveAttribute('aria-pressed', 'true');
    // The two fields show the days the preset stands for.
    expect(screen.getByLabelText(A.period.from)).toHaveValue(utcDay(-6));
    expect(screen.getByLabelText(A.period.to)).toHaveValue(utcDay());

    await user.click(screen.getByRole('button', { name: A.period.month }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('shows days typed by hand and refuses a period that is reversed or too long before asking', async () => {
    signInAs(mock, analyst);
    const asked = mockReports(mock);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/analytics?from=2026-03-01&to=2026-03-10');

    await screen.findByRole('heading', { level: 3, name: A.members.title });

    expect(asked).toEqual([{ from: '2026-03-01', to: '2026-03-10' }]);
    // None of the presets is the one in use.
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
    expect(screen.getByLabelText(A.period.from)).toHaveValue('2026-03-01');

    const from = screen.getByLabelText(A.period.from);
    const to = screen.getByLabelText(A.period.to);

    await user.clear(from);
    await user.type(from, '2026-03-20');
    await user.click(screen.getByRole('button', { name: A.period.apply }));

    expect(await screen.findByText(A.period.reversed)).toBeInTheDocument();
    expect(asked).toHaveLength(1);

    await user.clear(from);
    await user.type(from, '2025-01-01');
    await user.click(screen.getByRole('button', { name: A.period.apply }));

    expect(await screen.findByText(A.period.tooLong)).toBeInTheDocument();
    expect(asked).toHaveLength(1);

    await user.clear(from);
    await user.type(from, '2026-02-01');
    await user.clear(to);
    await user.type(to, '2026-02-28');
    await user.click(screen.getByRole('button', { name: A.period.apply }));

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(router.state.location.search).toBe('?from=2026-02-01&to=2026-02-28');
    expect(screen.queryByText(A.period.tooLong)).not.toBeInTheDocument();
  });

  it('is reached from the menu of the dashboard and closed to those without the permission', async () => {
    signInAs(mock, analyst);
    mockReports(mock);
    mock.onGet('/admin/dashboard/statistics').reply(404, fail('not_found', 'Not found.'));
    finishApiMock(mock);
    const first = renderApp('/admin');

    const menu = (await screen.findAllByRole('navigation', { name: arAdmin.shell.sidebarLabel }))[0];

    expect(within(menu).getByRole('link', { name: arAdmin.nav.analytics })).toHaveAttribute('href', '/admin/analytics');

    first.unmount();
    mock.resetHandlers();
    mock.onGet('/settings').reply(200, ok({ values: {}, localized: {}, languageCode: 'ar', defaultLanguage: null, supportedLanguages: [] }));
    signInAs(mock, editor);
    finishApiMock(mock);
    renderApp('/admin/analytics');

    expect(await screen.findByText(arCommon.pages.forbiddenTitle)).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/admin/dashboard/analytics')).toBe(false);
  });

  it('says what went wrong when the report cannot be read and asks again on request', async () => {
    signInAs(mock, analyst);
    let attempts = 0;

    mock.onGet('/admin/dashboard/analytics').reply(() => {
      attempts += 1;

      return attempts === 1 ? [500, fail('server_error', 'Unexpected.')] : [200, ok(report({}))];
    });
    finishApiMock(mock);
    const { user } = renderApp('/admin/analytics');

    await user.click(await screen.findByRole('button', { name: arCommon.actions.retry }));

    expect(await screen.findByRole('heading', { level: 3, name: A.members.title })).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
