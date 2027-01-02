/**
 * What every page needs of the structured data (schema.org, JSON-LD): the helpers and the description of the site
 * itself, which the home page carries. The descriptions of single items are in `structuredData.ts`, fetched with
 * the pages that show such items.
 */
export type StructuredData = Record<string, unknown>;

export const CONTEXT = 'https://schema.org';
const DESCRIPTION_LENGTH = 300;

export interface SiteIdentity {
  name: string;
  url: string;
}

/** One line of limited length, as a description is shown in a result or a preview. */
export function shorten(text: string | null | undefined, length = DESCRIPTION_LENGTH): string | undefined {
  const plain = (text ?? '').split(/\s+/).filter(Boolean).join(' ');

  if (!plain) {
    return undefined;
  }

  return plain.length <= length ? plain : `${plain.slice(0, length - 1).trimEnd()}…`;
}

/** An address a program outside the site can open: absolute, and only over http or https. */
export function absoluteUrl(address: string | null | undefined, siteUrl: string): string | undefined {
  const value = (address ?? '').trim();

  if (!value) {
    return undefined;
  }

  if (value.startsWith('//')) {
    return `https:${value}`;
  }

  if (value.startsWith('/')) {
    return `${siteUrl}${value}`;
  }

  return /^https?:\/\//i.test(value) ? value : undefined;
}

export function isoDuration(seconds: number | null | undefined): string | undefined {
  return seconds && seconds > 0 ? `PT${Math.floor(seconds)}S` : undefined;
}

/** Leaves out what is unknown: an empty property says something wrong, a missing one says nothing. */
export function compact(data: StructuredData): StructuredData {
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined && value !== null && value !== ''));
}

export function publisher(site: SiteIdentity): StructuredData {
  return { '@type': 'Organization', name: site.name, url: site.url };
}

export function siteData(site: SiteIdentity, options: { language: string; logoUrl?: string; profiles?: string[] }): StructuredData[] {
  const profiles = (options.profiles ?? []).filter((address) => /^https?:\/\//i.test(address));

  return [
    {
      '@context': CONTEXT,
      '@type': 'WebSite',
      name: site.name,
      url: site.url,
      inLanguage: options.language,
      potentialAction: { '@type': 'SearchAction', target: `${site.url}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
    compact({ '@context': CONTEXT, '@type': 'Organization', name: site.name, url: site.url, logo: options.logoUrl, sameAs: profiles.length > 0 ? profiles : undefined }),
  ];
}

