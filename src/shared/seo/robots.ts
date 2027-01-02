/**
 * The text of `robots.txt`, written into the build by `vite.config.ts`.
 *
 * Only the dashboard and the pages of a signed-in member are closed to crawlers: nothing there can be read without
 * signing in. The sign-in pages and the search results stay open and say `noindex` themselves, which a crawler can
 * only see on a page it is allowed to fetch. `/api/` must stay open as well: a search engine that draws the pages
 * like a browser asks the API for what they show.
 */
export const CLOSED_PATHS = ['/admin', '/account'] as const;

export const SITEMAP_PATH = '/api/v1/seo/sitemap.xml';

function origin(address: string | undefined): string | null {
  const value = (address ?? '').trim().replace(/\/+$/, '');

  return /^https?:\/\/[^/]+$/i.test(value) ? value : null;
}

/** Where the sitemap index is: on the API when it has an address of its own, on the site when the site passes `/api` on to it. */
export function sitemapUrl(apiOrigin: string | undefined, siteUrl: string | undefined): string | null {
  const host = origin(apiOrigin) ?? origin(siteUrl);

  return host ? `${host}${SITEMAP_PATH}` : null;
}

export function robotsText(apiOrigin: string | undefined, siteUrl: string | undefined): string {
  const sitemap = sitemapUrl(apiOrigin, siteUrl);
  const lines = ['User-agent: *', ...CLOSED_PATHS.map((path) => `Disallow: ${path}`)];

  if (sitemap) {
    lines.push('', `Sitemap: ${sitemap}`);
  }

  return `${lines.join('\n')}\n`;
}
