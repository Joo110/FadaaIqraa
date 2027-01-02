import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { contentDetails, contentSummary, season, seriesDetails, seriesSummary } from '@/test/seriesApi';

const S = arMedia.series;
const P = arMedia.player;

const episodes = [
  contentSummary('ep-1', 'بداية الوحي', { durationSeconds: 1500, summary: 'في غار حراء' }),
  contentSummary('ep-2', 'الدعوة السرية', { durationSeconds: 1620 }),
  contentSummary('ep-3', 'الهجرة إلى الحبشة', { durationSeconds: 1700 }),
];
const madinah = [contentSummary('ep-4', 'الهجرة إلى المدينة', { durationSeconds: 1800 })];
const sirah = seriesDetails('sirah', 'السيرة النبوية', [season('season-1', 1, episodes, 'العهد المكي'), season('season-2', 2, madinah, 'العهد المدني')], {
  summary: 'سيرة النبي صلى الله عليه وسلم في حلقات.',
  description: 'وصف مفصل للسلسلة.',
  releaseYear: 2026,
  categoryId: 'category-1',
  categoryName: 'السيرة',
  trailerUrl: 'https://media.example.test/trailers/sirah.mp4',
});

describe('series for visitors', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/series/sirah').reply(200, ok(sirah));
    mock.onGet('/series').reply((config) => {
      const params = config.params as { type?: string; search?: string; categoryId?: string };

      if (params.categoryId) {
        return [200, ok(paged([seriesSummary('sirah', 'السيرة النبوية'), seriesSummary('companions', 'رجال حول الرسول', { episodeCount: 12 })], undefined, 1, 13))];
      }

      const all = [
        seriesSummary('sirah', 'السيرة النبوية', { seasonCount: 2, episodeCount: 4 }),
        seriesSummary('andalus', 'الأندلس: التاريخ المصور', { type: 'Documentary', episodeCount: 6 }),
      ];

      return [200, ok(paged(all.filter((item) => (!params.type || item.type === params.type) && (!params.search || item.title.includes(params.search))), undefined, 1, 24))];
    });
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the published series as posters and narrows them by kind', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/series');

    expect(await screen.findByRole('heading', { level: 1, name: S.title })).toBeInTheDocument();

    const sirahCard = (await screen.findByRole('link', { name: 'السيرة النبوية' })).closest('article') as HTMLElement;

    expect(screen.getByRole('link', { name: 'السيرة النبوية' })).toHaveAttribute('href', '/series/sirah');
    expect(within(sirahCard).getByText('المواسم: 2 · الحلقات: 4')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'الأندلس: التاريخ المصور' })).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: S.kindLabel }), 'Documentary');

    await waitFor(() => expect(screen.queryByRole('link', { name: 'السيرة النبوية' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'الأندلس: التاريخ المصور' })).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/series').at(-1)?.params).toMatchObject({ type: 'Documentary', sort: 'Latest', pageSize: 24 });
  });

  it('shows a series with its seasons and episodes and starts a visitor at the first episode', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/series/sirah');

    expect(await screen.findByRole('heading', { level: 1, name: 'السيرة النبوية' })).toBeInTheDocument();
    expect(screen.getByText('سيرة النبي صلى الله عليه وسلم في حلقات.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: S.watchFirst })).toHaveAttribute('href', '/content/ep-1');

    // The first season is open; each episode carries its number, its length and the way to watch it later.
    const first = screen.getByRole('link', { name: /بداية الوحي/ }).closest('li') as HTMLElement;

    expect(within(first).getByRole('link')).toHaveAttribute('href', '/content/ep-1');
    expect(within(first).getByText('25:00')).toBeInTheDocument();
    expect(within(first).getByText('في غار حراء')).toBeInTheDocument();
    expect(within(first).getByRole('button', { name: new RegExp(arCommon.library.watchLater) })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /الهجرة إلى المدينة/ })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: S.season }), 'season-2');

    expect(screen.getByRole('link', { name: /الهجرة إلى المدينة/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /بداية الوحي/ })).not.toBeInTheDocument();

    // Other series of the same category are offered, without the one that is open.
    const similar = await screen.findByRole('heading', { name: S.similar });
    const rail = similar.closest('section') as HTMLElement;

    expect(within(rail).getByRole('link', { name: 'رجال حول الرسول' })).toBeInTheDocument();
    expect(within(rail).queryByRole('link', { name: 'السيرة النبوية' })).not.toBeInTheDocument();
    // A visitor has no history, so nothing is asked about one.
    expect(mock.history.get.some((request) => request.url?.startsWith('/me/series'))).toBe(false);
  });

  it('takes a member to the episode they stopped in, opens its season and marks what was watched', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/series/sirah/progress').reply(
      200,
      ok([
        { contentItemId: 'ep-4', positionSeconds: 600, durationSeconds: 1800, isCompleted: false, updatedAt: '2027-01-01T09:00:00Z' },
        { contentItemId: 'ep-1', positionSeconds: 1500, durationSeconds: 1500, isCompleted: true, updatedAt: '2026-12-30T09:00:00Z' },
      ]),
    );
    finishApiMock(mock);
    const { user } = renderApp('/series/sirah');

    const resume = await screen.findByRole('link', { name: 'تابع: الموسم 2، الحلقة 1' });

    expect(resume).toHaveAttribute('href', '/content/ep-4');

    // The season of that episode is the one shown, with a line for how far the member got.
    const current = screen.getByRole('link', { name: /الهجرة إلى المدينة/ }).closest('li') as HTMLElement;

    expect(within(current).getByText('شوهد: 33٪')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: S.season }), 'season-1');

    const finished = screen.getByRole('link', { name: /بداية الوحي/ }).closest('li') as HTMLElement;

    expect(within(finished).getByText(S.watched)).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: /الدعوة السرية/ }).closest('li') as HTMLElement).queryByText(S.watched)).not.toBeInTheDocument();
  });

  it('offers the episode after the last one a member finished', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/series/sirah/progress').reply(200, ok([{ contentItemId: 'ep-3', positionSeconds: 1700, durationSeconds: 1700, isCompleted: true, updatedAt: '2027-01-01T09:00:00Z' }]));
    finishApiMock(mock);
    renderApp('/series/sirah');

    expect(await screen.findByRole('link', { name: 'التالي: الموسم 2، الحلقة 1' })).toHaveAttribute('href', '/content/ep-4');
  });

  it('plays the trailer in a dialog', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/series/sirah');

    await user.click(await screen.findByRole('button', { name: S.trailer }));

    const dialog = await screen.findByRole('dialog', { name: 'الإعلان التشويقي: السيرة النبوية' });

    expect(dialog.querySelector('video')).toHaveAttribute('src', 'https://media.example.test/trailers/sirah.mp4');
  });

  it('answers a series that does not exist with the not-found page', async () => {
    finishApiMock(mock);
    renderApp('/series/unknown');

    expect(await screen.findByRole('heading', { level: 1, name: arCommon.pages.notFoundTitle })).toBeInTheDocument();
  });
});

describe('watching an episode', () => {
  let mock: MockAdapter;

  const episode = contentDetails('ep-2', 'الدعوة السرية', {
    mediaUrl: 'https://media.example.test/2027/01/a2/media.mp4',
    durationSeconds: 1620,
    video: {
      posterUrl: 'https://media.example.test/2027/01/a2/poster.jpg',
      width: 1920,
      height: 1080,
      isAdaptive: false,
      renditions: [],
      textTracks: [{ languageCode: 'en', label: 'English', kind: 'Subtitles', url: 'https://media.example.test/2027/01/a2/en.vtt', isDefault: false }],
    },
    series: {
      id: 'sirah',
      slug: 'sirah',
      title: 'السيرة النبوية',
      posterUrl: null,
      seasonNumber: 1,
      seasonTitle: 'العهد المكي',
      seasonCount: 2,
      episodeNumber: 2,
      episodeCount: 4,
      previous: { slug: 'ep-1', title: 'بداية الوحي', thumbnailUrl: null, durationSeconds: 1500, seasonNumber: 1, episodeNumber: 1 },
      next: { slug: 'ep-3', title: 'الهجرة إلى الحبشة', thumbnailUrl: null, durationSeconds: 1700, seasonNumber: 1, episodeNumber: 3 },
    },
  });

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content/ep-2').reply(200, ok(episode));
    mock.onGet('/content/ep-2/related').reply(200, ok([]));
    mock.onGet('/series/sirah').reply(200, ok(sirah));
  });

  afterEach(() => {
    mock.restore();
  });

  it('opens with the player, resumes for a member and records how far they get', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/progress/ep-2').reply(200, ok({ contentItemId: 'ep-2', positionSeconds: 300, durationSeconds: 1620, isCompleted: false, updatedAt: '2027-01-01T09:00:00Z' }));
    mock.onGet('/me/series/sirah/progress').reply(200, ok([{ contentItemId: 'ep-2', positionSeconds: 300, durationSeconds: 1620, isCompleted: false, updatedAt: '2027-01-01T09:00:00Z' }]));
    mock.onPut('/me/progress/ep-2').reply((config) => [200, ok({ contentItemId: 'ep-2', ...(JSON.parse(config.data as string) as object), isCompleted: false, updatedAt: '2027-01-01T10:00:00Z' })]);
    finishApiMock(mock);
    const { container } = renderApp('/content/ep-2');

    expect(await screen.findByRole('heading', { level: 1, name: 'الدعوة السرية' })).toBeInTheDocument();

    const video = container.querySelector('video') as HTMLVideoElement;
    let position = 0;

    expect(video).toHaveAttribute('src', episode.mediaUrl);
    expect(video).toHaveAttribute('poster', 'https://media.example.test/2027/01/a2/poster.jpg');
    expect(video.querySelectorAll('track')).toHaveLength(1);
    Object.defineProperty(video, 'duration', { configurable: true, get: () => 1620 });
    Object.defineProperty(video, 'currentTime', {
      configurable: true,
      get: () => position,
      set: (next: number) => {
        position = next;
      },
    });

    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/me/progress/ep-2')).toBe(true));
    fireEvent.loadedMetadata(video);
    await waitFor(() => expect(position).toBe(300));
    expect(screen.getByText(new RegExp(P.resumed))).toBeInTheDocument();

    position = 420;
    fireEvent.pause(video);

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0]?.data as string)).toEqual({ positionSeconds: 420, durationSeconds: 1620 });
  });

  it('shows where the episode stands in its series and leads to the ones around it', async () => {
    finishApiMock(mock);
    const { user, router } = renderApp('/content/ep-2');

    const context = await screen.findByRole('region', { name: 'السيرة النبوية' });

    expect(within(context).getByText('الموسم 1، الحلقة 2')).toBeInTheDocument();
    expect(within(context).getByRole('link', { name: 'السيرة النبوية' })).toHaveAttribute('href', '/series/sirah');
    expect(within(context).getByRole('link', { name: S.previousEpisode })).toHaveAttribute('href', '/content/ep-1');
    expect(within(context).getByRole('link', { name: S.nextEpisodeShort })).toHaveAttribute('href', '/content/ep-3');

    // The episodes of the season are listed beside it, the open one marked.
    const current = (await within(context).findByRole('link', { name: /الدعوة السرية/ })).closest('li') as HTMLElement;

    expect(current).toHaveAttribute('aria-current', 'true');
    expect(within(current).getByText(S.nowPlaying)).toBeInTheDocument();
    expect(within(context).getAllByRole('listitem')).toHaveLength(3);

    // The player itself offers the next episode, and a visitor's progress is sent nowhere.
    mock.onGet('/content/ep-3').reply(200, ok(contentDetails('ep-3', 'الهجرة إلى الحبشة', { mediaUrl: 'https://media.example.test/2027/01/a3/media.mp4' })));
    await user.click(screen.getByRole('button', { name: P.nextEpisode }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/content/ep-3'));
    expect(router.state.location.state).toEqual({ autoplay: true });
    expect(mock.history.put).toHaveLength(0);
    expect(mock.history.get.some((request) => request.url?.startsWith('/me/progress'))).toBe(false);
  });

  it('keeps a video kept on YouTube in the frame of its provider', async () => {
    mock.onGet('/content/lecture').reply(200, ok(contentDetails('lecture', 'محاضرة', { mediaUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })));
    mock.onGet('/content/lecture/related').reply(200, ok([]));
    finishApiMock(mock);
    const { container } = renderApp('/content/lecture');

    expect(await screen.findByRole('heading', { level: 1, name: 'محاضرة' })).toBeInTheDocument();
    expect(container.querySelector('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1');
    expect(container.querySelector('video')).toBeNull();
  });
});
