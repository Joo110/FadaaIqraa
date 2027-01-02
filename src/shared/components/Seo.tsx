import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { LANGUAGE_PARAMETER, languageFromAddress } from '@/i18n/config';
import { getSelectableLanguages, subscribeToLanguages } from '@/i18n/languages';
import { siteConfig } from '@/shared/api';
import { absoluteUrl } from '@/shared/seo/siteData';
import type { StructuredData } from '@/shared/seo/siteData';

export type PageType = 'website' | 'article' | 'profile' | 'video.other' | 'video.tv_show';

export interface SeoProps {
  title?: string;
  description?: string | null;
  image?: string | null;
  /** What the page is, for link previews (Open Graph). */
  type?: PageType;
  /** Keeps the page out of search engines: everything personal, the dashboard, results of a search. */
  noIndex?: boolean;
  /** schema.org data about the page. Built with the helpers of `@/shared/seo/structuredData`. */
  structuredData?: StructuredData | StructuredData[] | null;
}

const MANAGED = 'data-seo';
const DEFAULT_IMAGE = '/icon-192.png';

/** The public address of the site: the one the build was given, or the one the page was opened on. */
export function siteUrl(): string {
  return siteConfig.url || window.location.origin;
}

/** The address of a page of the site in one language: `…/series?lang=tr`. Without a language it is the address that follows the visitor's own choice. */
export function pageUrl(path: string, languageCode?: string | null): string {
  const address = `${siteUrl()}${path === '/' ? '/' : path}`;

  return languageCode ? `${address}?${LANGUAGE_PARAMETER}=${encodeURIComponent(languageCode)}` : address;
}

function upsertMeta(attribute: 'name' | 'property', key: string, content: string | null): void {
  const selector = `meta[${attribute}="${key}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);

  if (content === null) {
    element?.remove();
    return;
  }

  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.setAttribute('content', content);
}

function removeManaged(kind: string): void {
  document.head.querySelectorAll(`[${MANAGED}="${kind}"]`).forEach((element) => element.remove());
}

function addLink(kind: string, rel: string, href: string, hreflang?: string): void {
  const link = document.createElement('link');

  link.setAttribute(MANAGED, kind);
  link.setAttribute('rel', rel);
  link.setAttribute('href', href);

  if (hreflang) {
    link.setAttribute('hreflang', hreflang);
  }

  document.head.appendChild(link);
}

function languageCodes(): string {
  return getSelectableLanguages()
    .map((language) => language.code)
    .join(',');
}

/**
 * The title, the description and everything else a page tells browsers, link previews and search engines about
 * itself. A page that may be indexed also names its own address (canonical) and the address of the same page in
 * every language of the interface (`?lang=…`), so that a search engine can offer each reader their own language.
 */
export function Seo({ title, description, image, type = 'website', noIndex = false, structuredData = null }: SeoProps) {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const languages = useSyncExternalStore(subscribeToLanguages, languageCodes, languageCodes);
  const fullTitle = title ? t('meta.titleTemplate', { title }) : t('meta.siteTitle');
  const fullDescription = description?.trim() ? description.trim().slice(0, 300) : t('meta.description');
  const data = useMemo(() => JSON.stringify(structuredData === null ? [] : Array.isArray(structuredData) ? structuredData : [structuredData]), [structuredData]);

  useEffect(() => {
    const site = siteUrl();
    const ownImage = absoluteUrl(image, site);
    // A page opened through a link that names a language (`?lang=en`) is the page of that language.
    const ownLanguage = languageFromAddress() === i18n.language ? i18n.language : null;
    const address = pageUrl(pathname, ownLanguage);

    document.title = fullTitle;
    upsertMeta('name', 'description', fullDescription);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : null);
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', fullDescription);
    upsertMeta('property', 'og:url', address);
    upsertMeta('property', 'og:locale', i18n.language);
    upsertMeta('property', 'og:image', ownImage ?? `${site}${DEFAULT_IMAGE}`);
    upsertMeta('name', 'twitter:card', ownImage ? 'summary_large_image' : 'summary');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', fullDescription);
    upsertMeta('name', 'twitter:image', ownImage ?? `${site}${DEFAULT_IMAGE}`);

    removeManaged('address');

    if (!noIndex) {
      addLink('address', 'canonical', address);
      addLink('address', 'alternate', pageUrl(pathname), 'x-default');

      for (const code of languages.split(',').filter(Boolean)) {
        addLink('address', 'alternate', pageUrl(pathname, code), code);
      }
    }
  }, [fullTitle, fullDescription, image, type, noIndex, pathname, languages, i18n.language]);

  useEffect(() => {
    removeManaged('data');

    for (const entry of noIndex ? [] : (JSON.parse(data) as StructuredData[])) {
      const script = document.createElement('script');

      script.setAttribute(MANAGED, 'data');
      script.type = 'application/ld+json';
      // JSON inside a script element: `<` is written as an escape so that no text of an item can end the element.
      script.textContent = JSON.stringify(entry).replace(/</g, '\\u003c');
      document.head.appendChild(script);
    }

    // The data describes this page only: the next one must not inherit it.
    return () => removeManaged('data');
  }, [data, noIndex]);

  return null;
}
