import { useEffect } from 'react';

import { isHttpUrl } from '@/shared/utils/url';

import { usePublicSettings } from '../hooks/usePlatform';

const COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const COLOR_VARIABLES: ReadonlyArray<readonly [setting: string, variable: string]> = [
  ['branding.primaryColor', '--color-primary'],
  ['branding.accentColor', '--color-gold'],
  ['branding.backgroundColor', '--color-ivory'],
  ['branding.darkColor', '--color-deep'],
];

const FAVICON_SETTING = 'branding.faviconUrl';

export function BrandTheme() {
  const { data } = usePublicSettings();

  useEffect(() => {
    if (!data) {
      return;
    }

    const root = document.documentElement;

    for (const [setting, variable] of COLOR_VARIABLES) {
      const value = data.values[setting]?.trim();

      if (value && COLOR_PATTERN.test(value)) {
        root.style.setProperty(variable, value);
      } else {
        root.style.removeProperty(variable);
      }
    }

    const favicon = data.values[FAVICON_SETTING]?.trim();
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');

    if (link && favicon && isHttpUrl(favicon)) {
      link.href = favicon;
    }
  }, [data]);

  return null;
}
