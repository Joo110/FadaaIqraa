import { http } from '@/shared/api';

import type { ContentLanguage, CreateLanguageRequest, PublicSettings, Setting, SettingValueRequest, UpdateLanguageRequest } from '../types/platform.types';

/**
 * Settings that exist once per language. The stored key is the base key followed by the language code
 * (`platform.name.fr`); the API also resolves each base key for the language of the request.
 */
export const LOCALIZED_SETTINGS = {
  name: 'platform.name',
  slogan: 'platform.slogan',
  heroTitle: 'homepage.hero.title',
  heroSubtitle: 'homepage.hero.subtitle',
  address: 'contact.address',
} as const;

export const SETTING_KEYS = {
  website: 'platform.website',
  logoUrl: 'branding.logoUrl',
  logoDarkUrl: 'branding.logoDarkUrl',
  contactEmail: 'contact.email',
  contactPhone: 'contact.phone',
  contactAddress: 'contact.address',
} as const;

export const SOCIAL_SETTINGS = [
  { key: 'social.youtube', label: 'YouTube' },
  { key: 'social.x', label: 'X' },
  { key: 'social.facebook', label: 'Facebook' },
  { key: 'social.instagram', label: 'Instagram' },
  { key: 'social.telegram', label: 'Telegram' },
  { key: 'social.whatsapp', label: 'WhatsApp' },
  { key: 'social.tiktok', label: 'TikTok' },
] as const;

export const platformService = {
  getPublicSettings(signal?: AbortSignal): Promise<PublicSettings> {
    return http.get<PublicSettings>('/settings', { signal });
  },
  getLanguages(signal?: AbortSignal): Promise<ContentLanguage[]> {
    return http.get<ContentLanguage[]>('/languages', { signal });
  },
};

export const adminPlatformService = {
  getSettings(signal?: AbortSignal): Promise<Setting[]> {
    return http.get<Setting[]>('/admin/settings', { signal });
  },
  updateSettings(settings: SettingValueRequest[]): Promise<Setting[]> {
    return http.put<Setting[]>('/admin/settings', { settings });
  },
  getLanguages(signal?: AbortSignal): Promise<ContentLanguage[]> {
    return http.get<ContentLanguage[]>('/admin/languages', { signal });
  },
  createLanguage(request: CreateLanguageRequest): Promise<ContentLanguage> {
    return http.post<ContentLanguage>('/admin/languages', request);
  },
  updateLanguage(id: string, request: UpdateLanguageRequest): Promise<ContentLanguage> {
    return http.put<ContentLanguage>(`/admin/languages/${id}`, request);
  },
  setLanguageStatus(id: string, isActive: boolean): Promise<ContentLanguage> {
    return http.patch<ContentLanguage>(`/admin/languages/${id}/status`, { isActive });
  },
  setDefaultLanguage(id: string): Promise<ContentLanguage> {
    return http.put<ContentLanguage>(`/admin/languages/${id}/default`);
  },
};
