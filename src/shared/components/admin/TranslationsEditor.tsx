import { Check, CircleDashed, Languages, Trash2, TriangleAlert } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { useController } from 'react-hook-form';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getLanguages } from '@/i18n/languages';
import type { TextDirection } from '@/i18n/languages';
import { useSelectableLanguages } from '@/i18n/useLanguages';
import type { TranslationFieldSpec, TranslationFormValue, TranslationStatus } from '@/shared/types/translations';
import { Button, TextAreaField, TextField } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { blankTranslation, hasTranslationText, translationStatus } from '@/shared/utils/translations';

interface LanguageOption {
  /** The code the API uses, lower case. */
  code: string;
  /** The BCP 47 tag for `lang`. */
  tag: string;
  label: string;
  name: string;
  dir: TextDirection;
}

/** English keeps the place it had before the editor existed: its tab is always there, translated or not. */
const DEFAULT_PINNED: readonly string[] = ['en'];

export interface TranslationsEditorProps<TField extends string> {
  fields: readonly TranslationFieldSpec<TField>[];
  value: TranslationFormValue<TField>[];
  onChange: (value: TranslationFormValue<TField>[]) => void;
  /** The language of the main fields of the form. It is not offered as a translation. */
  sourceLanguageCode: string;
  /** The current text of the main fields. Shown next to each field and used to tell complete from partial. */
  source?: Partial<Record<TField, string | null>>;
  /** The validation message of a field of the translation at `index` of `value`. */
  errorFor?: (index: number, field: TField | 'languageCode') => string | undefined;
  /** A validation message about the list as a whole. */
  listError?: string;
  pinned?: readonly string[];
  title?: string;
  description?: string;
  className?: string;
}

const STATUS_STYLES: Record<TranslationStatus, string> = {
  complete: 'text-primary',
  partial: 'text-warning',
  empty: 'text-ink-muted',
};

function StatusIcon({ status }: { status: TranslationStatus }) {
  if (status === 'complete') {
    return <Check aria-hidden="true" className="size-4" />;
  }

  return <CircleDashed aria-hidden="true" className={cn('size-4', status === 'empty' && 'opacity-50')} />;
}

/**
 * Edits the translations of one entity inside its form.
 *
 * Every language is a tab. The text lives in the value of the form, not in the tabs, so moving between languages
 * never loses what has been typed. A language is only sent to the API when it has text, which keeps translations
 * optional: nothing forces an editor to fill in all languages, and an unfinished one is marked as partial.
 */
export function TranslationsEditor<TField extends string>({
  fields,
  value,
  onChange,
  sourceLanguageCode,
  source,
  errorFor,
  listError,
  pinned = DEFAULT_PINNED,
  title,
  description,
  className,
}: TranslationsEditorProps<TField>) {
  const { t } = useTranslation();
  const selectable = useSelectableLanguages();
  const baseId = useId();
  const sourceKey = sourceLanguageCode.toLowerCase();
  const fieldNames = useMemo(() => fields.map((field) => field.name), [fields]);
  const [opened, setOpened] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const options = useMemo(() => {
    const map = new Map<string, LanguageOption>();

    for (const item of selectable) {
      if (item.backendCode !== sourceKey) {
        map.set(item.backendCode, { code: item.backendCode, tag: item.code, label: item.nativeName, name: item.name, dir: item.dir });
      }
    }

    // A translation in a language that has been switched off since is still shown, so it can be read and removed.
    for (const entry of value) {
      const code = entry.languageCode.toLowerCase();

      if (code !== sourceKey && !map.has(code)) {
        const known = getLanguages().find((item) => item.backendCode === code);
        map.set(code, known ? { code, tag: known.code, label: known.nativeName, name: known.name, dir: known.dir } : { code, tag: code, label: code, name: code, dir: 'ltr' });
      }
    }

    return map;
  }, [selectable, value, sourceKey]);

  const indexByCode = useMemo(() => new Map(value.map((entry, index) => [entry.languageCode.toLowerCase(), index])), [value]);

  const statusOf = (code: string): TranslationStatus => {
    const index = indexByCode.get(code);
    return translationStatus(index === undefined ? undefined : value[index], fields, source);
  };

  const hasError = (code: string): boolean => {
    const index = indexByCode.get(code);

    if (index === undefined || !errorFor) {
      return false;
    }

    return Boolean(errorFor(index, 'languageCode')) || fieldNames.some((field) => Boolean(errorFor(index, field)));
  };

  const tabs = [...options.values()].filter((option) => pinned.includes(option.code) || indexByCode.has(option.code) || opened.includes(option.code) || option.code === selected);
  const firstWithError = tabs.find((tab) => hasError(tab.code))?.code ?? null;
  const active = tabs.find((tab) => tab.code === selected) ?? tabs[0] ?? null;
  const remaining = [...options.values()].filter((option) => !tabs.some((tab) => tab.code === option.code));

  // A validation error in a language that is not on screen would go unnoticed: bring its tab forward. This runs when
  // the first language with an error changes, not on every render, so the other tabs stay reachable meanwhile.
  useEffect(() => {
    if (firstWithError) {
      setSelected(firstWithError);
    }
  }, [firstWithError]);

  let complete = 0;
  let partial = 0;

  for (const option of options.values()) {
    const status = statusOf(option.code);
    complete += status === 'complete' ? 1 : 0;
    partial += status === 'partial' ? 1 : 0;
  }

  const activeIndex = active ? indexByCode.get(active.code) : undefined;
  const activeEntry = activeIndex === undefined ? undefined : value[activeIndex];

  const update = (field: TField, text: string) => {
    if (!active) {
      return;
    }

    const next = { ...(activeEntry ?? blankTranslation(active.code, fieldNames)), [field]: text } as TranslationFormValue<TField>;

    if (!hasTranslationText(next, fieldNames)) {
      // Nothing left in this language: it is no longer a translation. The tab stays open for typing.
      setOpened((current) => (current.includes(active.code) ? current : [...current, active.code]));
      onChange(value.filter((_, index) => index !== activeIndex));
    } else if (activeIndex === undefined) {
      onChange([...value, next]);
    } else {
      onChange(value.map((entry, index) => (index === activeIndex ? next : entry)));
    }
  };

  const remove = () => {
    if (!active) {
      return;
    }

    setOpened((current) => current.filter((code) => code !== active.code));
    setSelected(null);

    if (activeIndex !== undefined) {
      onChange(value.filter((_, index) => index !== activeIndex));
    }
  };

  const add = (code: string) => {
    if (options.has(code)) {
      setOpened((current) => (current.includes(code) ? current : [...current, code]));
      setSelected(code);
    }
  };

  const panelId = `${baseId}-panel`;
  const languageError = activeIndex !== undefined ? errorFor?.(activeIndex, 'languageCode') : undefined;
  const activeHasText = hasTranslationText(activeEntry, fieldNames);

  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-4', className)}>
      <legend className="mb-1 flex items-center gap-2 text-lg font-bold text-primary">
        <Languages aria-hidden="true" className="size-5" />
        {title ?? t('translations.title')}
      </legend>
      <p className="text-base text-ink-muted">{description ?? t('translations.description')}</p>

      <p className="text-sm text-ink-muted" aria-live="polite">
        {t('translations.summary', { complete, partial, missing: options.size - complete - partial })}
      </p>

      {listError ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {listError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label={t('translations.languages')} className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const status = statusOf(tab.code);
            const invalid = hasError(tab.code);
            const isActive = tab.code === active?.code;

            return (
              <button
                key={tab.code}
                type="button"
                role="tab"
                id={`${baseId}-tab-${tab.code}`}
                aria-selected={isActive}
                aria-controls={panelId}
                onClick={() => setSelected(tab.code)}
                className={cn(
                  'inline-flex h-10 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors',
                  isActive ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:border-primary/50',
                  invalid && !isActive && 'border-danger text-danger',
                )}
              >
                <span lang={tab.tag} dir={tab.dir}>
                  {tab.label}
                </span>
                {/* A space between the name and the status, for the accessible name; a flex row does not draw it. */}{' '}
                {invalid ? (
                  <TriangleAlert aria-hidden="true" className={cn('size-4', isActive ? 'text-white' : 'text-danger')} />
                ) : (
                  <span className={cn('inline-flex', isActive ? 'text-white' : STATUS_STYLES[status])}>
                    <StatusIcon status={status} />
                  </span>
                )}
                <span className="sr-only">{invalid ? t('translations.hasErrors') : t(`translations.status.${status}`)}</span>
              </button>
            );
          })}
        </div>

        {remaining.length > 0 ? (
          <label className="inline-flex items-center gap-2">
            <span className="sr-only">{t('translations.add')}</span>
            <select
              value=""
              onChange={(event) => add(event.target.value)}
              className="h-10 max-w-56 rounded-full border border-dashed border-primary/50 bg-surface px-3 pe-8 text-sm font-semibold text-primary hover:border-primary focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35"
            >
              <option value="">{t('translations.addPlaceholder')}</option>
              {remaining.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label === option.name ? option.label : `${option.label} · ${option.name}`}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {active ? (
        <div id={panelId} role="tabpanel" aria-labelledby={`${baseId}-tab-${active.code}`} className="flex flex-col gap-4 rounded-2xl border border-line bg-mist/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={cn('inline-flex items-center gap-2 text-sm font-semibold', STATUS_STYLES[statusOf(active.code)])}>
              <StatusIcon status={statusOf(active.code)} />
              <span>
                <bdi lang={active.tag}>{active.label}</bdi>: {t(`translations.status.${statusOf(active.code)}`)}
              </span>
            </p>
            {activeHasText ? (
              <Button variant="ghost" size="sm" onClick={remove}>
                <Trash2 aria-hidden="true" className="size-4" />
                {t('translations.remove')}
              </Button>
            ) : null}
          </div>

          {languageError ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {languageError}
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((spec) => {
              const reference = source?.[spec.name]?.trim();
              const shared = {
                label: t('translations.fieldIn', { field: spec.label, language: active.label }),
                lang: active.tag,
                dir: active.dir,
                maxLength: spec.maxLength,
                required: Boolean(spec.primary) && activeHasText,
                value: activeEntry?.[spec.name] ?? '',
                error: activeIndex === undefined ? undefined : errorFor?.(activeIndex, spec.name),
              };

              return (
                <div key={spec.name} className={cn('flex min-w-0 flex-col gap-1.5', spec.multiline && 'sm:col-span-2')}>
                  {spec.multiline ? (
                    <TextAreaField rows={spec.rows ?? 4} {...shared} onChange={(event) => update(spec.name, event.target.value)} />
                  ) : (
                    <TextField {...shared} onChange={(event) => update(spec.name, event.target.value)} />
                  )}
                  {reference ? (
                    <p className="line-clamp-2 text-sm text-ink-muted">
                      <span className="font-semibold">{t('translations.source')}:</span> <bdi>{reference}</bdi>
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-4 text-base text-ink-muted">{t('translations.none')}</p>
      )}
    </fieldset>
  );
}

type NestedErrors = Record<number, Record<string, { message?: string } | undefined> | undefined> & { message?: string; root?: { message?: string } };

export type TranslationsFieldProps<TValues extends FieldValues, TField extends string> = Omit<
  TranslationsEditorProps<TField>,
  'value' | 'onChange' | 'errorFor' | 'listError'
> & {
  control: Control<TValues>;
  name: FieldPath<TValues>;
};

/** The translation editor as a field of a react-hook-form form. */
export function TranslationsField<TValues extends FieldValues, TField extends string>({ control, name, ...editor }: TranslationsFieldProps<TValues, TField>) {
  const { field, fieldState } = useController({ control, name });
  const value = field.value as TranslationFormValue<TField>[];
  const errors = fieldState.error as NestedErrors | undefined;
  const sourceKey = editor.sourceLanguageCode.toLowerCase();
  const { onChange } = field;

  // The language of the main fields cannot be a translation of itself. When the source language of the form is
  // changed to one that has a translation, that translation is dropped; its text now belongs in the main fields.
  useEffect(() => {
    if (value.some((entry) => entry.languageCode.toLowerCase() === sourceKey)) {
      onChange(value.filter((entry) => entry.languageCode.toLowerCase() !== sourceKey));
    }
  }, [onChange, sourceKey, value]);

  return (
    <TranslationsEditor<TField>
      {...editor}
      value={value}
      onChange={onChange}
      errorFor={(index, key) => errors?.[index]?.[key]?.message ?? (key === 'languageCode' ? (errors?.[index] as { message?: string } | undefined)?.message : undefined)}
      listError={errors?.root?.message ?? errors?.message}
    />
  );
}
