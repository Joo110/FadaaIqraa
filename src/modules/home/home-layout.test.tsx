import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApiMock, finishApiMock, ok, paged, publicSettings, renderApp, stations } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

import { HeroBanners } from './components/HeroBanners';
import { HOME_SECTION_KEYS } from './types/home.types';
import type { HeroBanner, HomeData } from './types/home.types';

function banner(id: string, overrides: Partial<HeroBanner> = {}): HeroBanner {
  return { id, title: `لافتة ${id}`, description: null, imageUrl: null, stationId: null, stationSlug: null, stationName: null, isLive: false, watchUrl: null, moreUrl: null, ...overrides };
}

function homeData(overrides: Partial<HomeData> = {}): HomeData {
  return {
    settings: publicSettings,
    stations,
    liveStations: [],
    featuredContent: [],
    latestContent: [],
    popularContent: [],
    academies: [],
    featuredCourses: [],
    banners: [],
    sections: [...HOME_SECTION_KEYS],
    ...overrides,
  };
}

const RAMADAN = banner('ramadan', {
  title: 'ختمة رمضان',
  description: 'تلاوات يومية طوال الشهر',
  imageUrl: 'https://cdn.example.test/media/2026/12/abc123/o-1600x900.webp',
  stationId: 'station-2',
  stationSlug: 'quran-kareem',
  stationName: 'إقرأ للقرآن الكريم',
  isLive: true,
  watchUrl: '/stations/quran-kareem',
  moreUrl: 'https://example.org/ramadan',
});

describe('home page as an administrator arranged it', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('opens with the banner instead of the default hero', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ banners: [RAMADAN] })));
    finishApiMock(mock);
    renderApp('/');

    const carousel = await screen.findByRole('region', { name: 'أبرز ما في المنصة' });

    expect(within(carousel).getByRole('heading', { level: 1, name: 'ختمة رمضان' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(within(carousel).getByText('تلاوات يومية طوال الشهر')).toBeInTheDocument();
    expect(within(carousel).getByText('مباشر')).toBeInTheDocument();
    expect(within(carousel).getByRole('link', { name: 'إقرأ للقرآن الكريم' })).toHaveAttribute('href', '/stations/quran-kareem');

    // A path of the site stays inside the application; a web address opens in a new tab.
    const watch = within(carousel).getByRole('link', { name: 'شاهد الآن' });
    expect(watch).toHaveAttribute('href', '/stations/quran-kareem');
    expect(watch).not.toHaveAttribute('target');
    const more = within(carousel).getByRole('link', { name: /اعرف المزيد/ });
    expect(more).toHaveAttribute('href', 'https://example.org/ramadan');
    expect(more).toHaveAttribute('target', '_blank');
    expect(more).toHaveAttribute('rel', 'noopener noreferrer');

    const image = carousel.querySelector('img[srcset]') as HTMLImageElement;
    expect(image).toHaveAttribute('fetchpriority', 'high');
    expect(image.getAttribute('srcset')).toContain('w960.webp 960w');

    // One banner needs no controls.
    expect(within(carousel).queryByRole('button', { name: 'اللافتة التالية' })).not.toBeInTheDocument();
    expect(within(carousel).queryByRole('button', { name: 'إيقاف التبديل التلقائي' })).not.toBeInTheDocument();
  });

  it('shows no live badge, channel or button that the banner does not have', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ banners: [banner('plain', { title: 'لافتة بلا إضافات', moreUrl: 'javascript:alert(1)' })] })));
    finishApiMock(mock);
    renderApp('/');

    const carousel = await screen.findByRole('region', { name: 'أبرز ما في المنصة' });

    expect(within(carousel).getByRole('heading', { level: 1, name: 'لافتة بلا إضافات' })).toBeInTheDocument();
    expect(within(carousel).queryByText('مباشر')).not.toBeInTheDocument();
    // An address that is neither a page of the site nor a web address is never made a link.
    expect(within(carousel).queryAllByRole('link')).toHaveLength(0);
  });

  it('falls back to the page of the linked channel for the watch button', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ banners: [banner('channel', { stationId: 'station-31', stationSlug: 'history', stationName: 'إقرأ للتاريخ' })] })));
    finishApiMock(mock);
    renderApp('/');

    const carousel = await screen.findByRole('region', { name: 'أبرز ما في المنصة' });

    expect(within(carousel).getByRole('link', { name: 'شاهد الآن' })).toHaveAttribute('href', '/stations/history');
  });

  it('lets the visitor step through several banners and pause them', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ banners: [banner('one', { title: 'اللافتة الأولى' }), banner('two', { title: 'اللافتة الثانية' }), banner('three', { title: 'اللافتة الثالثة' })] })));
    finishApiMock(mock);
    const { user } = renderApp('/');

    const carousel = await screen.findByRole('region', { name: 'أبرز ما في المنصة' });

    expect(within(carousel).getByRole('group', { name: '1 من 3' })).toBeInTheDocument();
    expect(within(carousel).getByRole('heading', { level: 1, name: 'اللافتة الأولى' })).toBeInTheDocument();

    await user.click(within(carousel).getByRole('button', { name: 'اللافتة التالية' }));
    expect(within(carousel).getByRole('heading', { level: 1, name: 'اللافتة الثانية' })).toBeInTheDocument();
    expect(within(carousel).getByRole('group', { name: '2 من 3' })).toHaveAttribute('aria-live', 'polite');

    await user.click(within(carousel).getByRole('button', { name: 'اللافتة السابقة' }));
    await user.click(within(carousel).getByRole('button', { name: 'اللافتة السابقة' }));
    expect(within(carousel).getByRole('heading', { level: 1, name: 'اللافتة الثالثة' })).toBeInTheDocument();

    await user.click(within(carousel).getByRole('button', { name: 'إيقاف التبديل التلقائي' }));
    expect(within(carousel).getByRole('button', { name: 'تشغيل التبديل التلقائي' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows the sections in the order of the API and leaves out the ones that are switched off', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ sections: ['content', 'live'] })));
    finishApiMock(mock);
    renderApp('/');

    const content = await screen.findByRole('heading', { level: 2, name: 'من محتوى المنصة' });
    const live = screen.getByRole('heading', { level: 2, name: 'على الهواء الآن' });

    expect(content.compareDocumentPosition(live) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'محطات فضاء إقرأ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'أبواب المعرفة' })).not.toBeInTheDocument();
  });

  it('keeps the usual order for an API that sends no list of sections', async () => {
    const { sections: _sections, banners: _banners, ...older } = homeData();
    mock.onGet('/home').reply(200, ok(older));
    finishApiMock(mock);
    renderApp('/');

    const stationsHeading = await screen.findByRole('heading', { level: 2, name: 'محطات فضاء إقرأ' });
    const live = screen.getByRole('heading', { level: 2, name: 'على الهواء الآن' });

    expect(live.compareDocumentPosition(stationsHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'أبواب المعرفة' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'أبرز ما في المنصة' })).not.toBeInTheDocument();
  });
});

describe('banner rotation', () => {
  const three = [banner('one', { title: 'الأولى' }), banner('two', { title: 'الثانية' }), banner('three', { title: 'الثالثة' })];

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function show() {
    return render(
      <MemoryRouter>
        <HeroBanners banners={three} />
      </MemoryRouter>,
    );
  }

  it('moves to the next banner by itself and starts again after the last', () => {
    show();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الأولى');
    expect(screen.getByRole('group')).toHaveAttribute('aria-live', 'off');

    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الثانية');

    act(() => vi.advanceTimersByTime(16000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الأولى');
  });

  it('stays where it is while paused, while the pointer is on it and while the visitor works inside it', () => {
    show();
    const region = screen.getByRole('region');

    fireEvent.click(screen.getByRole('button', { name: 'إيقاف التبديل التلقائي' }));
    act(() => vi.advanceTimersByTime(30000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الأولى');

    fireEvent.click(screen.getByRole('button', { name: 'تشغيل التبديل التلقائي' }));
    fireEvent.mouseEnter(region);
    act(() => vi.advanceTimersByTime(30000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الأولى');

    fireEvent.mouseLeave(region);
    fireEvent.focus(screen.getByRole('button', { name: 'اللافتة التالية' }));
    act(() => vi.advanceTimersByTime(30000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الأولى');

    fireEvent.blur(screen.getByRole('button', { name: 'اللافتة التالية' }), { relatedTarget: document.body });
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الثانية');
  });

  it('does not move by itself for a visitor who asked for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    show();

    act(() => vi.advanceTimersByTime(60000));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الأولى');
    expect(screen.getByRole('button', { name: 'تشغيل التبديل التلقائي' })).toBeInTheDocument();
  });
});
