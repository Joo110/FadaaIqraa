export interface ContentLanguage {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  isRightToLeft: boolean;
  isActive: boolean;
  isDefault: boolean;
  displayOrder: number;
}

export interface PublicSettings {
  values: Record<string, string | null>;
  /** The settings that exist per language, by base key (`platform.name`), already in the language of the request. */
  localized: Record<string, string | null>;
  languageCode: string;
  defaultLanguage: ContentLanguage | null;
  supportedLanguages: ContentLanguage[];
  /** The keys of the themed pages that have something to show. An API from before those pages does not send it. */
  hubs?: string[];
  /** The season that is on now, if any. */
  season?: { key: string; startsAt: string | null; endsAt: string | null } | null;
}

/** `Date` is a day without a time, written as year-month-day. */
export type SettingValueType = 'Text' | 'Url' | 'Email' | 'Number' | 'Boolean' | 'Color' | 'Date';

export interface Setting {
  key: string;
  value: string | null;
  group: string;
  valueType: SettingValueType;
  isPublic: boolean;
  description: string;
  /** For a setting that exists per language: the key without the language, and the language. */
  baseKey: string | null;
  languageCode: string | null;
}

export interface SettingValueRequest {
  key: string;
  value: string | null;
}

export interface CreateLanguageRequest {
  code: string;
  name: string;
  nativeName: string;
  isRightToLeft: boolean;
  isActive: boolean;
  displayOrder: number;
}

export interface UpdateLanguageRequest {
  name: string;
  nativeName: string;
  isRightToLeft: boolean;
  displayOrder: number;
}

export interface SocialLink {
  key: string;
  label: string;
  url: string;
}

export interface PlatformIdentity {
  logoUrl: string | null;
  logoDarkUrl: string | null;
  /** The texts below are in the language of the interface, or the closest language the platform has them in. */
  name: string | null;
  slogan: string | null;
  heroTitle: string | null;
  heroSubtitle: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  social: SocialLink[];
  contentLanguages: ContentLanguage[];
}
