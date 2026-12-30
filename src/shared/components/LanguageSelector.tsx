import { Check, Globe } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { changeLanguage } from '@/i18n/config';
import { useCurrentLanguage, useSelectableLanguages } from '@/i18n/useLanguages';
import { cn } from '@/shared/utils/cn';

export interface LanguageSelectorProps {
  tone?: 'dark' | 'light';
  variant?: 'popover' | 'inline';
  onChanged?: () => void;
}

function LanguageGrid({ onSelect }: { onSelect: (code: string) => void }) {
  const { t, i18n } = useTranslation();
  // The languages the server has enabled: the thirty the interface ships with, and any an administrator added.
  const languages = useSelectableLanguages();

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid max-h-[55dvh] grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
        {languages.map((item) => {
          const selected = item.code === i18n.language;

          return (
            <li key={item.code}>
              <button
                type="button"
                lang={item.code}
                dir={item.dir}
                aria-pressed={selected}
                onClick={() => onSelect(item.code)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start transition-colors',
                  selected ? 'bg-primary text-white' : 'text-ink hover:bg-mist',
                )}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-semibold">{item.nativeName}</span>
                  <span dir="ltr" className={cn('truncate text-sm', selected ? 'text-white/80' : 'text-ink-muted')}>
                    {item.name}
                  </span>
                  {item.publicCoverage === 'complete' ? null : (
                    <span lang={i18n.language} dir="auto" className={cn('text-sm', selected ? 'text-white/80' : 'text-warning')}>
                      {item.publicCoverage === 'none' ? t('language.notTranslated') : t('language.partial')}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {item.status === 'machine-draft' && item.publicCoverage !== 'none' ? (
                    <span role="img" aria-label={t('language.draft')} title={t('language.draft')} className="size-2 rounded-full bg-gold" />
                  ) : null}
                  {selected ? <Check aria-hidden="true" className="size-5" /> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2 border-t border-line pt-3 text-sm text-ink-muted">
        <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-gold" />
        <span>
          <span className="font-semibold text-ink">{t('language.draft')}:</span> {t('language.draftNotice')}
        </span>
      </p>
    </div>
  );
}

export function LanguageSelector({ tone = 'dark', variant = 'popover', onChanged }: LanguageSelectorProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const current = useCurrentLanguage();

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const select = (code: string) => {
    setOpen(false);
    void changeLanguage(code).then(() => onChanged?.());
  };

  if (variant === 'inline') {
    return (
      <section aria-label={t('language.choose')} className="rounded-2xl bg-surface p-3 text-ink">
        <h3 className="px-2 pb-2 text-base font-bold text-primary">{t('language.choose')}</h3>
        <LanguageGrid onSelect={select} />
      </section>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`${t('language.title')}: ${current.nativeName}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'inline-flex h-10 items-center gap-1 rounded-full border px-2 text-sm font-semibold transition-colors sm:gap-2 sm:px-3',
          tone === 'dark' ? 'border-white/25 text-white hover:border-gold hover:text-gold' : 'border-line bg-surface text-primary hover:border-primary',
        )}
      >
        <Globe aria-hidden="true" className="size-5" />
        <span className="hidden sm:inline">{current.nativeName}</span>
        <span dir="ltr" className="uppercase sm:hidden">
          {current.code.slice(0, 2)}
        </span>
      </button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={t('language.choose')}
          className="absolute end-0 top-full z-50 mt-2 w-[min(calc(100vw-2rem),34rem)] rounded-2xl border border-line bg-surface p-4 text-ink shadow-raised animate-rise"
        >
          <h2 className="pb-3 text-lg font-bold text-primary">{t('language.choose')}</h2>
          <LanguageGrid onSelect={select} />
        </div>
      ) : null}
    </div>
  );
}
