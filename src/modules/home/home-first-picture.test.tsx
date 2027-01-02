import { act, fireEvent, screen, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ContentSummary } from '@/modules/content';
import type { SmartImageProps } from '@/shared/components/SmartImage';
import { createApiMock, finishApiMock, ok, paged, publicSettings, renderApp, stations } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

import { forgetFirstPicture } from './pages/HomePage';
import { HOME_SECTION_KEYS } from './types/home.types';
import type { HomeData } from './types/home.types';

/** `early`: the picture of the first banner is there when the page is drawn, as it is when it was fetched ahead. */
const arrival = vi.hoisted(() => ({ early: false }));

vi.mock('@/shared/components/SmartImage', async (original) => {
  const actual = await original<typeof import('@/shared/components/SmartImage')>();

  function SmartImage(props: SmartImageProps) {
    const { priority, onSettled } = props;

    // A layout effect runs before the effects of the page, which is the order a picture from the cache arrives in.
    useLayoutEffect(() => {
      if (arrival.early && priority === 'high') {
        onSettled?.();
      }
    }, [priority, onSettled]);

    return <actual.SmartImage {...props} />;
  }

  return { ...actual, SmartImage };
});

const CARD_PICTURE = 'https://cdn.example.test/cards/lesson.jpg';

function summary(id: string, title: string): ContentSummary {
  return {
    id,
    slug: id,
    title,
    summary: null,
    type: 'Video',
    thumbnailUrl: CARD_PICTURE,
    authorName: null,
    durationSeconds: null,
    languageCode: 'ar',
    stationId: 'station-2',
    stationSlug: 'quran-kareem',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    stationNameEn: null,
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    categoryNameEn: null,
    ageGroup: null,
    isFeatured: false,
    startsAt: null,
    publishedAt: '2026-12-01T10:00:00Z',
    viewCount: 0,
    displayLanguageCode: 'ar',
  };
}

const HOME: HomeData = {
  settings: publicSettings,
  stations,
  liveStations: [],
  featuredContent: [],
  latestContent: [],
  popularContent: [],
  academies: [],
  featuredCourses: [],
  banners: [{ id: 'banner-1', title: 'رحلة المصحف', description: null, imageUrl: 'https://cdn.example.test/banner.jpg', stationId: null, stationSlug: null, stationName: null, isLive: false, watchUrl: null, moreUrl: null, layout: 'Cinematic' }],
  sections: [...HOME_SECTION_KEYS],
  layout: {
    entries: [{ kind: 'section', section: { id: 'latest', title: 'أضيف حديثاً', style: 'Standard', kind: 'Content', personal: false, moreUrl: null, content: [summary('c-1', 'درس جديد')], broadcasts: [], podcasts: [], episodes: [] } }],
    hasMore: false,
    nextOffset: 1,
  },
};

async function advance(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

function cardPicture(): HTMLImageElement | null {
  return within(screen.getByRole('region', { name: 'أضيف حديثاً' })).queryByRole('presentation') as HTMLImageElement | null;
}

describe('pictures below the first banner', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    forgetFirstPicture();
    arrival.early = false;
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mock.onGet('/home').reply(200, ok(HOME));
    mockPublicStations(mock);
    finishApiMock(mock);
  });

  afterEach(() => {
    vi.useRealTimers();
    mock.restore();
  });

  it('wait for the picture of the banner and follow a moment after it', async () => {
    renderApp('/');

    const carousel = await screen.findByRole('region', { name: 'أبرز ما في المنصة' });

    await screen.findByRole('region', { name: 'أضيف حديثاً' });
    await advance(1000);
    expect(cardPicture()).toBeNull();

    fireEvent.load(carousel.querySelector('img') as HTMLImageElement);
    await advance(200);
    expect(cardPicture()).toBeNull();

    await advance(150);
    expect(cardPicture()).toHaveAttribute('src', CARD_PICTURE);
  });

  it('follow just as soon when the picture of the banner was there before the page was drawn', async () => {
    arrival.early = true;
    renderApp('/');

    await screen.findByRole('region', { name: 'أبرز ما في المنصة' });
    await screen.findByRole('region', { name: 'أضيف حديثاً' });

    // Not after the seconds a picture that never comes is given.
    await advance(400);
    expect(cardPicture()).toHaveAttribute('src', CARD_PICTURE);
  });

  it('stop waiting after a few seconds for a picture that does not come', async () => {
    renderApp('/');

    await screen.findByRole('region', { name: 'أبرز ما في المنصة' });
    await screen.findByRole('region', { name: 'أضيف حديثاً' });
    await advance(3500);
    expect(cardPicture()).toBeNull();

    await advance(600);
    expect(cardPicture()).toHaveAttribute('src', CARD_PICTURE);
  });
});
