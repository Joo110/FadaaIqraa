import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export interface SeoProps {
  title?: string;
  description?: string | null;
  image?: string | null;
  noIndex?: boolean;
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

export function Seo({ title, description, image, noIndex = false }: SeoProps) {
  const { t, i18n } = useTranslation();
  const fullTitle = title ? t('meta.titleTemplate', { title }) : t('meta.siteTitle');
  const fullDescription = description?.trim() ? description.trim().slice(0, 300) : t('meta.description');

  useEffect(() => {
    document.title = fullTitle;
    upsertMeta('name', 'description', fullDescription);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', fullDescription);
    upsertMeta('property', 'og:url', window.location.href);
    upsertMeta('property', 'og:locale', i18n.language);
    upsertMeta('property', 'og:image', image?.trim() ? image.trim() : `${window.location.origin}/icon-192.png`);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : null);
  }, [fullTitle, fullDescription, image, noIndex, i18n.language]);

  return null;
}
