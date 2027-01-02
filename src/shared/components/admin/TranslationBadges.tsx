import { useTranslation } from 'react-i18next';

import { getLanguages } from '@/i18n/languages';
import { cn } from '@/shared/utils/cn';

/** The name of a language in that language, for a code the API uses. Falls back to the code itself. */
export function languageLabel(code: string | null | undefined): string {
  if (!code) {
    return '';
  }

  const key = code.toLowerCase();
  return getLanguages().find((language) => language.backendCode === key)?.nativeName ?? code;
}

export interface TranslationBadgesProps {
  codes: readonly string[] | null | undefined;
  source?: string | null;
  /** The most translations named one by one; the rest are counted in one last badge that lists them when pointed at. */
  max?: number;
  className?: string;
}

/**
 * The languages an item has been translated into, as compact badges. With `source`, the original language is listed
 * first and marked, so a table row shows at a glance what exists and what is missing.
 */
export function TranslationBadges({ codes, source, max, className }: TranslationBadgesProps) {
  const { t } = useTranslation();
  const sourceKey = source?.toLowerCase() ?? null;
  const translated = [...new Set((codes ?? []).map((code) => code.toLowerCase()))].filter((code) => code !== sourceKey);
  const named = max !== undefined && translated.length > max ? translated.slice(0, max) : translated;
  const rest = translated.slice(named.length);

  if (!sourceKey && translated.length === 0) {
    return <span className={cn('text-sm text-ink-muted', className)}>{t('translations.noneYet')}</span>;
  }

  return (
    <ul className={cn('flex flex-wrap gap-1', className)} aria-label={t('translations.column')}>
      {sourceKey ? (
        <li>
          <abbr
            title={`${languageLabel(sourceKey)} · ${t('translations.original')}`}
            className="inline-flex h-6 items-center rounded-md bg-primary px-1.5 text-xs font-bold uppercase text-white no-underline"
            dir="ltr"
          >
            {sourceKey}
          </abbr>
        </li>
      ) : null}
      {named.map((code) => (
        <li key={code}>
          <abbr title={languageLabel(code)} className="inline-flex h-6 items-center rounded-md bg-mist px-1.5 text-xs font-bold uppercase text-primary no-underline" dir="ltr">
            {code}
          </abbr>
        </li>
      ))}
      {rest.length > 0 ? (
        <li>
          <abbr title={rest.map(languageLabel).join(' · ')} className="inline-flex h-6 items-center rounded-md bg-mist px-1.5 text-xs font-bold text-primary no-underline" dir="ltr">
            +{rest.length}
          </abbr>
        </li>
      ) : null}
    </ul>
  );
}

/**
 * The name of an item in a dashboard table: in the language of the interface, with the Arabic original underneath
 * when the two differ, so an editor working in another language still recognises the record.
 */
export function LocalizedName({ name, original }: { name: string; original?: string | null }) {
  return (
    <span className="flex flex-col">
      <span className="font-bold text-primary">
        <bdi>{name}</bdi>
      </span>
      {original && original !== name ? (
        <span className="text-sm font-normal text-ink-muted">
          <bdi lang="ar">{original}</bdi>
        </span>
      ) : null}
    </span>
  );
}
