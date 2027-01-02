import { screen, waitFor } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { changeLanguage } from '@/i18n/config';
import { APP_LANGUAGES } from '@/i18n/languages';
import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { contentDetails } from '@/test/seriesApi';

import { CLOSED_PATHS, robotsText, sitemapUrl } from './robots';
import { absoluteUrl, mediaItemData, personData, questionData, shorten, siteData } from './structuredData';

const SITE = window.location.origin;
const site = { name: 'فضاء إقرأ', url: 'https://iqraaspace.com' };

function meta(attribute: 'name' | 'property', key: string): string | null {
  return document.head.querySelector(`meta[${attribute}="${key}"]`)?.getAttribute('content') ?? null;
}

function links(rel: string): HTMLLinkElement[] {
  return [...document.head.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"][data-seo]`)];
}

function structuredData(): Array<Record<string, unknown>> {
  return [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent ?? '{}') as Record<string, unknown>);
}

describe('structured data', () => {
  it('shortens a description to one line', () => {
    expect(shorten('  سطر أول\n\n سطر ثان ')).toBe('سطر أول سطر ثان');
    expect(shorten('   ')).toBeUndefined();
    expect(shorten(null)).toBeUndefined();

    const long = shorten('a'.repeat(400)) as string;

    expect(long).toHaveLength(300);
    expect(long.endsWith('…')).toBe(true);
  });

  it('makes a picture address absolute or leaves it out', () => {
    expect(absoluteUrl('/media/a.webp', site.url)).toBe('https://iqraaspace.com/media/a.webp');
    expect(absoluteUrl('https://cdn.example.org/a.webp', site.url)).toBe('https://cdn.example.org/a.webp');
    expect(absoluteUrl('//cdn.example.org/a.webp', site.url)).toBe('https://cdn.example.org/a.webp');
    expect(absoluteUrl('data:image/png;base64,AAAA', site.url)).toBeUndefined();
    expect(absoluteUrl('javascript:alert(1)', site.url)).toBeUndefined();
    expect(absoluteUrl(null, site.url)).toBeUndefined();
  });

  it('describes a video with a picture as a video and one without as an article', () => {
    const video = mediaItemData(site, {
      kind: 'video',
      title: 'تفسير سورة يس',
      description: 'شرح ميسر',
      url: 'https://iqraaspace.com/content/yasin',
      imageUrl: '/media/yasin.webp',
      languageCode: 'ar',
      publishedAt: '2026-12-01T10:00:00Z',
      durationSeconds: 1800,
      authorName: 'الشيخ عبد الله',
    });

    expect(video).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: 'تفسير سورة يس',
      description: 'شرح ميسر',
      thumbnailUrl: 'https://iqraaspace.com/media/yasin.webp',
      uploadDate: '2026-12-01T10:00:00Z',
      duration: 'PT1800S',
      inLanguage: 'ar',
      author: { '@type': 'Person', name: 'الشيخ عبد الله' },
      publisher: { '@type': 'Organization', name: 'فضاء إقرأ', url: 'https://iqraaspace.com' },
    });
    expect(video).not.toHaveProperty('headline');

    const plain = mediaItemData(site, { kind: 'video', title: 'بلا صورة', url: 'https://iqraaspace.com/content/x', publishedAt: null, durationSeconds: null });

    expect(plain['@type']).toBe('Article');
    expect(plain.headline).toBe('بلا صورة');
    expect(plain.description).toBe('بلا صورة');
    // What is unknown is left out instead of being written as an empty value.
    expect(Object.keys(plain)).not.toEqual(expect.arrayContaining(['datePublished', 'duration', 'image', 'author']));

    expect(mediaItemData(site, { kind: 'audio', title: 'تلاوة', url: 'https://iqraaspace.com/content/t' })['@type']).toBe('AudioObject');
  });

  it('describes the site with its search, a person and a question with its answer', () => {
    const [website, organization] = siteData(site, { language: 'ar', logoUrl: 'https://iqraaspace.com/icon-192.png', profiles: ['https://youtube.com/@iqraa', 'not-an-address'] });

    expect(website).toMatchObject({ '@type': 'WebSite', inLanguage: 'ar', potentialAction: { '@type': 'SearchAction', target: 'https://iqraaspace.com/search?q={search_term_string}' } });
    expect(organization).toMatchObject({ '@type': 'Organization', sameAs: ['https://youtube.com/@iqraa'] });
    expect(siteData(site, { language: 'ar' })[1]).not.toHaveProperty('sameAs');

    expect(personData(site, { name: 'الشيخ أحمد', description: null, url: 'https://iqraaspace.com/scholars/ahmad', jobTitle: ' مفسر ' })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'الشيخ أحمد',
      url: 'https://iqraaspace.com/scholars/ahmad',
      jobTitle: 'مفسر',
    });

    const question = questionData({ subject: 'حكم الصيام', body: 'ما حكم؟', answer: 'الجواب', url: 'https://iqraaspace.com/questions/1', publishedAt: '2026-01-02T00:00:00Z', answeredAt: '2026-01-01T00:00:00Z' });

    expect(question).toMatchObject({ '@type': 'QAPage', mainEntity: { '@type': 'Question', name: 'حكم الصيام', answerCount: 1, acceptedAnswer: { '@type': 'Answer', text: 'الجواب' } } });
  });
});

describe('robots.txt', () => {
  it('closes the dashboard and the pages of a member and names the sitemap of the API', () => {
    const text = robotsText('https://api.iqraaspace.com/', 'https://iqraaspace.com');

    expect(text).toBe('User-agent: *\nDisallow: /admin\nDisallow: /account\n\nSitemap: https://api.iqraaspace.com/api/v1/seo/sitemap.xml\n');
    expect(CLOSED_PATHS).toEqual(['/admin', '/account']);
    // The API must stay open: a search engine that draws the pages asks it for what they show.
    expect(text).not.toContain('/api/\n');
  });

  it('uses the address of the site when the site passes /api on, and names no sitemap without an address', () => {
    expect(sitemapUrl('', 'https://iqraaspace.com/')).toBe('https://iqraaspace.com/api/v1/seo/sitemap.xml');
    expect(sitemapUrl(undefined, undefined)).toBeNull();
    expect(sitemapUrl('/api', 'iqraaspace.com')).toBeNull();
    expect(robotsText(undefined, undefined)).toBe('User-agent: *\nDisallow: /admin\nDisallow: /account\n');
  });
});

describe('what a page tells search engines and link previews', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content/yasin').reply(
      200,
      ok(contentDetails('yasin', 'تفسير سورة يس', { summary: 'شرح ميسر للسورة', thumbnailUrl: 'https://media.example.org/yasin.webp', durationSeconds: 1800, authorName: 'الشيخ عبد الله', mediaUrl: 'https://media.example.org/yasin.m3u8' })),
    );
    mock.onGet('/content/yasin/related').reply(200, ok([]));
    mock.onGet('/content').reply(200, ok(paged([])));
  });

  afterEach(async () => {
    mock.restore();
    await changeLanguage('ar');
  });

  it('names its own address, the same page in every language, its kind and its picture', async () => {
    finishApiMock(mock);
    renderApp('/content/yasin');

    await screen.findByRole('heading', { level: 1, name: 'تفسير سورة يس' });
    await waitFor(() => expect(document.title).toBe(arCommon.meta.titleTemplate.replace('{{title}}', 'تفسير سورة يس')));

    expect(links('canonical').map((link) => link.href)).toEqual([`${SITE}/content/yasin`]);

    const alternates = links('alternate');

    expect(alternates).toHaveLength(APP_LANGUAGES.length + 1);
    expect(alternates[0].getAttribute('hreflang')).toBe('x-default');
    expect(alternates[0].href).toBe(`${SITE}/content/yasin`);
    expect(alternates.find((link) => link.getAttribute('hreflang') === 'tr')?.href).toBe(`${SITE}/content/yasin?lang=tr`);
    expect(new Set(alternates.map((link) => link.getAttribute('hreflang'))).size).toBe(alternates.length);

    expect(meta('property', 'og:type')).toBe('video.other');
    expect(meta('property', 'og:url')).toBe(`${SITE}/content/yasin`);
    expect(meta('property', 'og:image')).toBe('https://media.example.org/yasin.webp');
    expect(meta('property', 'og:description')).toBe('شرح ميسر للسورة');
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('name', 'twitter:title')).toBe(document.title);
    expect(meta('name', 'robots')).toBeNull();

    const [data] = structuredData();

    expect(structuredData()).toHaveLength(1);
    expect(data).toMatchObject({ '@type': 'VideoObject', name: 'تفسير سورة يس', url: `${SITE}/content/yasin`, duration: 'PT1800S', thumbnailUrl: 'https://media.example.org/yasin.webp' });
  });

  it('writes a text that looks like markup into the structured data without ending the script', async () => {
    mock.onGet('/content/odd').reply(200, ok(contentDetails('odd', 'عنوان </script><script>window.hacked = true</script>', { type: 'Article', body: 'نص' })));
    mock.onGet('/content/odd/related').reply(200, ok([]));
    finishApiMock(mock);
    renderApp('/content/odd');

    await waitFor(() => expect(structuredData()).toHaveLength(1));

    expect(structuredData()[0].headline).toBe('عنوان </script><script>window.hacked = true</script>');
    expect(document.head.querySelector('script[type="application/ld+json"]')?.textContent).not.toContain('</script>');
    expect((window as unknown as { hacked?: boolean }).hacked).toBeUndefined();
    expect(meta('property', 'og:type')).toBe('article');
    expect(meta('name', 'twitter:card')).toBe('summary');
    expect(meta('property', 'og:image')).toBe(`${SITE}/icon-192.png`);
  });

  it('keeps a private page out of search engines and carries nothing of the page before it', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/library').reply(200, ok({ counts: { favorites: 0, watchLater: 0, history: 0, channels: 0, people: 0, playlists: 0, series: 0 }, continueWatching: [], watchLater: [], favorites: [], playlists: [] }));
    finishApiMock(mock);
    const { router } = renderApp('/content/yasin');

    await waitFor(() => expect(structuredData()).toHaveLength(1));

    await router.navigate('/account/library');

    await waitFor(() => expect(meta('name', 'robots')).toBe('noindex, nofollow'));
    expect(links('canonical')).toHaveLength(0);
    expect(links('alternate')).toHaveLength(0);
    expect(structuredData()).toHaveLength(0);

    await router.navigate('/watch');

    await waitFor(() => expect(links('canonical').map((link) => link.href)).toEqual([`${SITE}/watch`]));
    expect(meta('name', 'robots')).toBeNull();
    expect(meta('property', 'og:type')).toBe('website');
    expect(document.title).toBe(arCommon.meta.titleTemplate.replace('{{title}}', arMedia.watch.title));
    expect(structuredData()).toHaveLength(0);
  });

  it('describes the site itself on the home page', async () => {
    mock.onGet('/home').reply(200, ok({ banners: [], announcement: null, layout: null, season: null }));
    finishApiMock(mock);
    renderApp('/');

    await waitFor(() => expect(structuredData().map((entry) => entry['@type'])).toEqual(['WebSite', 'Organization']));

    expect(structuredData()[0]).toMatchObject({ url: SITE, inLanguage: 'ar', potentialAction: { target: `${SITE}/search?q={search_term_string}` } });
    expect(links('canonical').map((link) => link.href)).toEqual([`${SITE}/`]);
    expect(links('alternate').find((link) => link.getAttribute('hreflang') === 'en')?.href).toBe(`${SITE}/?lang=en`);
  });
});
