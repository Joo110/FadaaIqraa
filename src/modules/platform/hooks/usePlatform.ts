import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { isHttpUrl } from '@/shared/utils/url';

import { LOCALIZED_SETTINGS, platformService, SETTING_KEYS, SOCIAL_SETTINGS } from '../services/platformService';
import type { PlatformIdentity, PublicSettings, SocialLink } from '../types/platform.types';

export const platformKeys = {
  settings: ['platform', 'settings'] as const,
  languages: ['platform', 'languages'] as const,
  adminSettings: ['admin', 'settings'] as const,
  adminLanguages: ['admin', 'languages'] as const,
};

const FIVE_MINUTES = 5 * 60_000;

export function usePublicSettings() {
  return useQuery({
    queryKey: platformKeys.settings,
    queryFn: ({ signal }) => platformService.getPublicSettings(signal),
    staleTime: FIVE_MINUTES,
  });
}

export function useContentLanguages() {
  return useQuery({
    queryKey: platformKeys.languages,
    queryFn: ({ signal }) => platformService.getLanguages(signal),
    staleTime: FIVE_MINUTES,
  });
}

function read(settings: PublicSettings | undefined, key: string): string | null {
  const value = settings?.values[key]?.trim();
  return value ? value : null;
}

/** A per-language setting exactly in `languageCode`, without falling back to another language. */
function readExact(settings: PublicSettings | undefined, baseKey: string, languageCode: string): string | null {
  return read(settings, `${baseKey}.${languageCode.toLowerCase()}`);
}

/** A per-language setting as the API resolved it: in the requested language, or the closest one that has a value. */
function readLocalized(settings: PublicSettings | undefined, baseKey: string): string | null {
  const value = settings?.localized?.[baseKey]?.trim();
  return value ? value : null;
}

/**
 * The identity of the platform for one interface language.
 *
 * The name and the address are proper names: when they do not exist in `languageCode`, the API's fallback is right.
 * The slogan and the hero texts are sentences, and the interface has its own translation of the defaults, so they
 * are only taken from the settings when they exist in exactly this language; a French page never shows an Arabic
 * subtitle under a French headline.
 */
export function toPlatformIdentity(settings: PublicSettings | undefined, languageCode: string): PlatformIdentity {
  const social: SocialLink[] = [];

  for (const entry of SOCIAL_SETTINGS) {
    const url = read(settings, entry.key);

    if (url && isHttpUrl(url)) {
      social.push({ key: entry.key, label: entry.label, url });
    }
  }

  return {
    logoUrl: read(settings, SETTING_KEYS.logoUrl),
    logoDarkUrl: read(settings, SETTING_KEYS.logoDarkUrl),
    name: readExact(settings, LOCALIZED_SETTINGS.name, languageCode) ?? readLocalized(settings, LOCALIZED_SETTINGS.name),
    slogan: readExact(settings, LOCALIZED_SETTINGS.slogan, languageCode),
    heroTitle: readExact(settings, LOCALIZED_SETTINGS.heroTitle, languageCode),
    heroSubtitle: readExact(settings, LOCALIZED_SETTINGS.heroSubtitle, languageCode),
    website: read(settings, SETTING_KEYS.website),
    email: read(settings, SETTING_KEYS.contactEmail),
    phone: read(settings, SETTING_KEYS.contactPhone),
    address: readExact(settings, LOCALIZED_SETTINGS.address, languageCode) ?? readLocalized(settings, LOCALIZED_SETTINGS.address) ?? read(settings, SETTING_KEYS.contactAddress),
    social,
    contentLanguages: settings?.supportedLanguages ?? [],
  };
}

export function usePlatformIdentity(): PlatformIdentity {
  const { data } = usePublicSettings();
  const { backendCode } = useCurrentLanguage();
  return useMemo(() => toPlatformIdentity(data, backendCode), [data, backendCode]);
}
