import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { findContentLanguage, languageAttributes } from '@/i18n/languages';
import type { TextDirection } from '@/i18n/languages';
import { useCurrentLanguage } from '@/i18n/useLanguages';
import { cn } from '@/shared/utils/cn';

/** The name of a language in that language, for a code of the API. Falls back to the code itself. */
function nativeName(code: string): string {
  return findContentLanguage(code)?.nativeName ?? code;
}

/**
 * The attributes for a block of text that came from the API. When the API says which language the text is in, the
 * block is marked with that language and its direction; otherwise the browser works the direction out from the text.
 */
export function contentTextAttributes(languageCode: string | null | undefined): { lang?: string; dir: TextDirection | 'auto' } {
  const known = languageAttributes(languageCode);
  return known.dir ? { lang: known.lang, dir: known.dir } : { dir: 'auto' };
}

/**
 * Tells the reader that a page is shown in another language than the interface because it has not been translated.
 * Without it a French reader who opens an Arabic article would have no way to tell a missing translation from a fault.
 */
export function TranslationFallbackNotice({ languageCode, className }: { languageCode: string | null | undefined; className?: string }) {
  const { t } = useTranslation();
  const current = useCurrentLanguage();
  const shown = languageCode?.toLowerCase();

  if (!shown || shown === current.backendCode) {
    return null;
  }

  return (
    <p role="note" className={cn('flex items-start gap-3 rounded-2xl border border-line bg-mist/60 px-4 py-3 text-base text-ink', className)}>
      <Languages aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
      <span>{t('translations.fallbackNotice', { language: nativeName(shown) })}</span>
    </p>
  );
}

/** The languages a page exists in, the original one included. Shown only when there is more than one. */
export function AvailableLanguages({ codes, className }: { codes: readonly string[] | null | undefined; className?: string }) {
  const { t } = useTranslation();
  const unique = [...new Set((codes ?? []).map((code) => code.toLowerCase()))];

  if (unique.length < 2) {
    return null;
  }

  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted', className)}>
      <Languages aria-hidden="true" className="size-4 shrink-0" />
      <span className="font-semibold">{t('translations.availableIn')}:</span>
      {unique.map((code, index) => (
        <span key={code}>
          <bdi lang={findContentLanguage(code)?.code}>{nativeName(code)}</bdi>
          {index < unique.length - 1 ? <span aria-hidden="true"> ·</span> : null}
        </span>
      ))}
    </p>
  );
}
