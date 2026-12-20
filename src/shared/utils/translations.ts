import { z } from 'zod';

import type { Translation, TranslationFieldSpec, TranslationFormValue, TranslationStatus } from '@/shared/types/translations';

import type { ValidationMessages } from './validation';

/** The longest text the API accepts for the body of an article, a lesson or an answer. */
export const TRANSLATION_BODY_LIMIT = 200_000;

function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim() === '';
}

export function hasTranslationText<TField extends string>(entry: TranslationFormValue<TField> | undefined, fields: readonly TField[]): boolean {
  return entry !== undefined && fields.some((field) => !isBlank(entry[field]));
}

export function blankTranslation<TField extends string>(languageCode: string, fields: readonly TField[]): TranslationFormValue<TField> {
  const entry: Record<string, string> = { languageCode };

  for (const field of fields) {
    entry[field] = '';
  }

  return entry as TranslationFormValue<TField>;
}

/**
 * Translations from the API as the value of a form. The source language is left out, because its text lives in the
 * main fields of the form, and so are entries without any text.
 */
export function toTranslationFormValues<TField extends string>(
  translations: readonly Translation<TField>[] | null | undefined,
  fields: readonly TField[],
  sourceLanguageCode?: string | null,
): TranslationFormValue<TField>[] {
  const source = sourceLanguageCode?.toLowerCase();
  const values: TranslationFormValue<TField>[] = [];

  for (const translation of translations ?? []) {
    const languageCode = translation.languageCode.toLowerCase();

    if (languageCode === source || values.some((value) => value.languageCode === languageCode)) {
      continue;
    }

    const entry = blankTranslation(languageCode, fields);

    for (const field of fields) {
      (entry as Record<string, string>)[field] = translation[field] ?? '';
    }

    if (hasTranslationText(entry, fields)) {
      values.push(entry);
    }
  }

  return values;
}

/**
 * The value of a form as the API expects it: trimmed, with empty fields as `null`. The order is kept, so the index
 * in a validation error of the API (`translations[2].name`) is the index of the entry in the form.
 */
export function toTranslationPayload<TField extends string>(values: readonly TranslationFormValue<TField>[], fields: readonly TField[]): Translation<TField>[] {
  return values
    .filter((value) => hasTranslationText(value, fields))
    .map((value) => {
      const entry: Record<string, string | null> = { languageCode: value.languageCode };

      for (const field of fields) {
        entry[field] = isBlank(value[field]) ? null : value[field].trim();
      }

      return entry as Translation<TField>;
    });
}

/**
 * How far a translation is. It is complete when it has the primary field and every field the source text has;
 * a field that is empty in the source is not expected in a translation either.
 */
export function translationStatus<TField extends string>(
  entry: TranslationFormValue<TField> | undefined,
  specs: readonly TranslationFieldSpec<TField>[],
  source?: Partial<Record<TField, string | null>>,
): TranslationStatus {
  if (!entry || !specs.some((spec) => !isBlank(entry[spec.name]))) {
    return 'empty';
  }

  const expected = specs.filter((spec) => spec.primary || (source ? !isBlank(source[spec.name]) : false));

  return expected.every((spec) => !isBlank(entry[spec.name])) ? 'complete' : 'partial';
}

/**
 * Validation of the `translations` value of a form. It mirrors the rules of the API: a translation needs its primary
 * field as soon as it has any text, and no field may be longer than its limit.
 */
export function translationsSchema<TField extends string>(
  specs: readonly TranslationFieldSpec<TField>[],
  messages: Pick<ValidationMessages, 'required' | 'maxLength'>,
): z.ZodType<TranslationFormValue<TField>[], TranslationFormValue<TField>[]> {
  const entry = z
    .custom<TranslationFormValue<TField>>((value) => typeof value === 'object' && value !== null && 'languageCode' in value)
    .superRefine((value, context) => {
      const hasText = specs.some((spec) => !isBlank(value[spec.name]));

      for (const spec of specs) {
        const text = (value[spec.name] as string | undefined)?.trim() ?? '';

        if (text.length > spec.maxLength) {
          context.addIssue({ code: 'custom', path: [spec.name], message: messages.maxLength(spec.maxLength) });
        } else if (spec.primary && hasText && text === '') {
          context.addIssue({ code: 'custom', path: [spec.name], message: messages.required });
        }
      }
    });

  return z.array(entry);
}

/** The codes of the languages that have a translation with text, upper-cased the way they are shown in tables. */
export function translatedLanguageCodes(translations: readonly { languageCode: string }[] | null | undefined): string[] {
  return [...new Set((translations ?? []).map((translation) => translation.languageCode.toLowerCase()))];
}
