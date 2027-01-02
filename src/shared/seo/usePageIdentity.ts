import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { languageFromAddress } from '@/i18n/config';
import { pageUrl, siteUrl } from '@/shared/components/Seo';

import type { SiteIdentity } from './siteData';

export interface PageIdentity {
  site: SiteIdentity;
  /** The address of the page as it names itself: with the language when the page was opened through a link that names one. */
  url: string;
}

/** What the structured data of a page says about where it is: the site it belongs to and its own address. */
export function usePageIdentity(): PageIdentity {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const name = t('brand.name');
  const language = i18n.language;

  return useMemo(() => ({ site: { name, url: siteUrl() }, url: pageUrl(pathname, languageFromAddress() === language ? language : null) }), [name, pathname, language]);
}
