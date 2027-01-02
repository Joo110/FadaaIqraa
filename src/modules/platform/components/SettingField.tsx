import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { getLanguages } from '@/i18n/languages';
import type { AppLanguage } from '@/i18n/languages';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { CheckboxField, FieldShell, TextAreaField, TextField } from '@/shared/ui';
import { isHttpUrl } from '@/shared/utils/url';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import type { Setting, SettingValueType } from '../types/platform.types';

const SETTING_LABEL_KEYS = [
  'platform_name',
  'platform_slogan',
  'platform_website',
  'branding_logoUrl',
  'branding_logoDarkUrl',
  'branding_faviconUrl',
  'branding_primaryColor',
  'branding_accentColor',
  'branding_backgroundColor',
  'branding_darkColor',
  'contact_email',
  'contact_phone',
  'contact_address',
  'social_youtube',
  'social_x',
  'social_facebook',
  'social_instagram',
  'social_telegram',
  'social_whatsapp',
  'social_tiktok',
  'homepage_hero_title',
  'homepage_hero_subtitle',
  'homepage_stationsCount',
  'homepage_featuredContentCount',
  'homepage_latestContentCount',
  'homepage_popularContentCount',
  'homepage_showAcademies',
  'live_chatBlockedWords',
  'prayer_tickerEnabled',
  'prayer_adhanAudioUrl',
  'assistant_enabled',
  'assistant_instructions',
  'assistant_dailyLimitMember',
  'assistant_dailyLimitGuest',
  'player_autoplayNext',
  'editorial_requireApproval',
  'season_ramadan_enabled',
  'season_ramadan_startsAt',
  'season_ramadan_endsAt',
] as const;

type SettingLabelKey = (typeof SETTING_LABEL_KEYS)[number];

/**
 * Settings that hold a picture of the platform. They take an upload, a picture from the library, or an address.
 * The site icon stays an address: uploads are stored as WebP, which not every browser accepts for a tab icon.
 */
const IMAGE_SETTINGS: readonly string[] = ['branding.logoUrl', 'branding.logoDarkUrl'];

/** Settings that hold several lines: a list with one entry on each line, or a longer text. */
const MULTILINE_SETTINGS: readonly string[] = ['live.chatBlockedWords', 'assistant.instructions'];

const COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** A day as the API stores it: year, month and day. */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LTR_TYPES: readonly SettingValueType[] = ['Url', 'Email', 'Number', 'Color', 'Date'];

/** The kind of field a value is typed into. A day gets the date picker of the browser. */
const INPUT_TYPES: Readonly<Partial<Record<SettingValueType, string>>> = { Url: 'url', Email: 'email', Number: 'number', Date: 'date' };

function isLabelKey(key: string): key is SettingLabelKey {
  return (SETTING_LABEL_KEYS as readonly string[]).includes(key);
}

function toSwatchValue(value: string): string {
  if (!COLOR_PATTERN.test(value)) {
    return '#000000';
  }

  return value.length === 4 ? `#${[...value.slice(1)].map((digit) => digit + digit).join('')}` : value;
}

export type SettingProblem = 'url' | 'email' | 'number' | 'color' | 'date' | 'length' | 'server';

export function validateSetting(setting: Setting, value: string): SettingProblem | null {
  const trimmed = value.trim();

  if (trimmed === '') {
    return null;
  }

  if (trimmed.length > FIELD_LIMITS.description) {
    return 'length';
  }

  switch (setting.valueType) {
    case 'Url':
      return isHttpUrl(trimmed) ? null : 'url';
    case 'Email':
      return EMAIL_PATTERN.test(trimmed) ? null : 'email';
    case 'Number':
      return /^\d+$/.test(trimmed) ? null : 'number';
    case 'Color':
      return COLOR_PATTERN.test(trimmed) ? null : 'color';
    case 'Date':
      return DATE_PATTERN.test(trimmed) && !Number.isNaN(Date.parse(trimmed)) ? null : 'date';
    default:
      return null;
  }
}

/** The language of a per-language setting (`platform.name.fr`), or `null` for a setting that exists once. */
export function settingLanguage(setting: Setting): AppLanguage | null {
  const code = setting.languageCode?.toLowerCase();
  return code ? (getLanguages().find((language) => language.backendCode === code) ?? null) : null;
}

export function useSettingLabel(): (setting: Setting) => string {
  const { t } = useTranslation(['admin', 'common']);

  return (setting) => {
    const key = (setting.languageCode && setting.baseKey ? setting.baseKey : setting.key).replaceAll('.', '_');
    const label = isLabelKey(key) ? t(`settings.labels.${key}`) : setting.description;

    if (!setting.languageCode) {
      return label;
    }

    return t('common:translations.fieldIn', { field: label, language: settingLanguage(setting)?.nativeName ?? setting.languageCode });
  };
}

type Translate = ReturnType<typeof useTranslation<['admin', 'common']>>['t'];

/** What is said under a field whose value cannot be saved. */
const PROBLEM_TEXT: Readonly<Record<SettingProblem, (t: Translate) => string>> = {
  url: (t) => t('common:validation.url'),
  email: (t) => t('common:validation.email'),
  number: (t) => t('common:validation.number'),
  color: (t) => t('settings.colorError'),
  date: (t) => t('settings.dateError'),
  length: (t) => t('common:validation.maxLength', { max: FIELD_LIMITS.description }),
  server: (t) => t('common:validation.serverRejected'),
};

export interface SettingFieldProps {
  setting: Setting;
  value: string;
  problem: SettingProblem | null;
  disabled: boolean;
  onChange: (value: string) => void;
}

export function SettingField({ setting, value, problem, disabled, onChange }: SettingFieldProps) {
  const { t } = useTranslation(['admin', 'common']);
  const label = useSettingLabel()(setting);
  const language = settingLanguage(setting);
  const colorId = useId();

  const error = problem === null ? undefined : PROBLEM_TEXT[problem](t);

  if (setting.valueType === 'Boolean') {
    return <CheckboxField label={label} checked={value === 'true'} disabled={disabled} onChange={(event) => onChange(event.target.checked ? 'true' : 'false')} />;
  }

  if (setting.valueType === 'Color') {
    return (
      <FieldShell id={colorId} label={label} error={error}>
        <div className="flex items-center gap-3">
          <input
            type="color"
            aria-label={label}
            value={toSwatchValue(value)}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            className="size-12 shrink-0 cursor-pointer rounded-xl border border-line bg-surface p-1 disabled:cursor-default"
          />
          <input
            id={colorId}
            dir="ltr"
            value={value}
            disabled={disabled}
            maxLength={7}
            aria-invalid={error ? true : undefined}
            onChange={(event) => onChange(event.target.value)}
            className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35 disabled:bg-mist"
          />
        </div>
      </FieldShell>
    );
  }

  if (IMAGE_SETTINGS.includes(setting.key)) {
    // A wordmark is rarely square, so the picture is uploaded in its own shape.
    return <ImageUploadField label={label} kind="Logo" aspect={null} value={value} disabled={disabled} error={error} onChange={onChange} className="sm:col-span-2" />;
  }

  if (MULTILINE_SETTINGS.includes(setting.key)) {
    return (
      <TextAreaField
        label={label}
        rows={6}
        dir="auto"
        value={value}
        disabled={disabled}
        error={error}
        maxLength={FIELD_LIMITS.description}
        onChange={(event) => onChange(event.target.value)}
        containerClassName="sm:col-span-2"
      />
    );
  }

  return (
    <TextField
      label={label}
      type={INPUT_TYPES[setting.valueType] ?? 'text'}
      inputMode={setting.valueType === 'Number' ? 'numeric' : undefined}
      min={setting.valueType === 'Number' ? 0 : undefined}
      dir={LTR_TYPES.includes(setting.valueType) ? 'ltr' : language?.dir}
      lang={language?.code}
      value={value}
      disabled={disabled}
      error={error}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
