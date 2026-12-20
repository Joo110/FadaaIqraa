import { describe, expect, it } from 'vitest';

import type { TranslationFieldSpec } from '@/shared/types/translations';

import { blankTranslation, toTranslationFormValues, toTranslationPayload, translatedLanguageCodes, translationsSchema, translationStatus } from './translations';

type Field = 'name' | 'specialization' | 'description';

const FIELDS: readonly Field[] = ['name', 'specialization', 'description'];

const SPECS: readonly TranslationFieldSpec<Field>[] = [
  { name: 'name', label: 'Name', maxLength: 20, primary: true },
  { name: 'specialization', label: 'Focus', maxLength: 30 },
  { name: 'description', label: 'Description', maxLength: 50, multiline: true },
];

const messages = { required: 'required', maxLength: (max: number) => `max ${max}` };

describe('translations of a record', () => {
  it('turns the translations of the API into form values, without the source language and without empty ones', () => {
    const values = toTranslationFormValues<Field>(
      [
        { languageCode: 'EN', name: 'History', specialization: null },
        { languageCode: 'ar', name: 'التاريخ' },
        { languageCode: 'fr', name: null, specialization: '  ', description: null },
        { languageCode: 'zh-CN', name: '历史', description: '伊斯兰历史' },
        { languageCode: 'en', name: 'Duplicate' },
      ],
      FIELDS,
      'ar',
    );

    expect(values).toEqual([
      { languageCode: 'en', name: 'History', specialization: '', description: '' },
      { languageCode: 'zh-cn', name: '历史', specialization: '', description: '伊斯兰历史' },
    ]);
    expect(toTranslationFormValues<Field>(null, FIELDS)).toEqual([]);
  });

  it('sends trimmed text, empty fields as null, and leaves out languages without text', () => {
    const payload = toTranslationPayload<Field>(
      [
        { languageCode: 'en', name: '  History ', specialization: '', description: '   ' },
        { ...blankTranslation<Field>('fr', FIELDS) },
        { languageCode: 'ur', name: 'تاریخ', specialization: 'اسلامی تاریخ', description: 'سطر ۱\nسطر ۲' },
      ],
      FIELDS,
    );

    expect(payload).toEqual([
      { languageCode: 'en', name: 'History', specialization: null, description: null },
      { languageCode: 'ur', name: 'تاریخ', specialization: 'اسلامی تاریخ', description: 'سطر ۱\nسطر ۲' },
    ]);
  });

  it('tells a complete translation from a partial one by what the source text has', () => {
    const source = { name: 'التاريخ', specialization: 'التاريخ الإسلامي', description: '' };

    expect(translationStatus(undefined, SPECS, source)).toBe('empty');
    expect(translationStatus(blankTranslation<Field>('en', FIELDS), SPECS, source)).toBe('empty');
    expect(translationStatus({ languageCode: 'en', name: 'History', specialization: '', description: '' }, SPECS, source)).toBe('partial');
    expect(translationStatus({ languageCode: 'en', name: '', specialization: 'Islamic history', description: '' }, SPECS, source)).toBe('partial');
    // The source has no description, so a translation is not expected to have one.
    expect(translationStatus({ languageCode: 'en', name: 'History', specialization: 'Islamic history', description: '' }, SPECS, source)).toBe('complete');
    // Without a source to compare with, the primary field decides.
    expect(translationStatus({ languageCode: 'en', name: 'History', specialization: '', description: '' }, SPECS)).toBe('complete');
  });

  it('requires the primary field of a translation that has other text, and enforces the limits', () => {
    const schema = translationsSchema(SPECS, messages);

    expect(schema.safeParse([]).success).toBe(true);
    expect(schema.safeParse([{ languageCode: 'en', name: 'History', specialization: '', description: '' }]).success).toBe(true);
    // An entry without any text is not a translation; it is dropped before sending, not reported.
    expect(schema.safeParse([blankTranslation<Field>('fr', FIELDS)]).success).toBe(true);

    const missingName = schema.safeParse([
      { languageCode: 'en', name: 'History', specialization: '', description: '' },
      { languageCode: 'fr', name: ' ', specialization: 'Histoire islamique', description: '' },
    ]);
    expect(missingName.success).toBe(false);
    expect(missingName.error?.issues.map((issue) => ({ path: issue.path, message: issue.message }))).toEqual([{ path: [1, 'name'], message: 'required' }]);

    const tooLong = schema.safeParse([{ languageCode: 'de', name: 'x'.repeat(21), specialization: 'y'.repeat(31), description: '' }]);
    expect(tooLong.error?.issues.map((issue) => ({ path: issue.path, message: issue.message }))).toEqual([
      { path: [0, 'name'], message: 'max 20' },
      { path: [0, 'specialization'], message: 'max 30' },
    ]);
  });

  it('counts characters, not bytes, so every script gets the same room', () => {
    const schema = translationsSchema(SPECS, messages);

    expect(schema.safeParse([{ languageCode: 'ar', name: 'ا'.repeat(20), specialization: '', description: '' }]).success).toBe(true);
    expect(schema.safeParse([{ languageCode: 'zh-cn', name: '历'.repeat(20), specialization: '', description: '' }]).success).toBe(true);
    expect(schema.safeParse([{ languageCode: 'hi', name: 'इ'.repeat(21), specialization: '', description: '' }]).success).toBe(false);
  });

  it('lists the languages a record is translated into once each', () => {
    expect(translatedLanguageCodes([{ languageCode: 'EN' }, { languageCode: 'fr' }, { languageCode: 'en' }])).toEqual(['en', 'fr']);
    expect(translatedLanguageCodes(null)).toEqual([]);
  });
});
