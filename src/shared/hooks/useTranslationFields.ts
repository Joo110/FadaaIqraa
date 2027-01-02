import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { TranslationFieldSpec } from '@/shared/types/translations';
import { TRANSLATION_BODY_LIMIT } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

export type ProfileField = 'name' | 'specialization' | 'description';
export type CategoryField = 'name' | 'description';
export type NameField = 'name';
export type BannerField = 'name' | 'description';
export type AnnouncementField = 'text';
export type ContentField = 'title' | 'summary' | 'body' | 'metaTitle' | 'metaDescription' | 'metaKeywords';
export type CourseField = 'title' | 'summary' | 'description';
export type ModuleField = 'title' | 'description';
export type LessonField = 'title' | 'summary' | 'body';
export type QuestionField = 'subject' | 'body' | 'answerBody' | 'answerReferences';
export type CountryField = 'name' | 'intro' | 'announcement';

export interface TranslationFieldSets {
  profile: readonly TranslationFieldSpec<ProfileField>[];
  category: readonly TranslationFieldSpec<CategoryField>[];
  name: readonly TranslationFieldSpec<NameField>[];
  banner: readonly TranslationFieldSpec<BannerField>[];
  announcement: readonly TranslationFieldSpec<AnnouncementField>[];
  content: readonly TranslationFieldSpec<ContentField>[];
  course: readonly TranslationFieldSpec<CourseField>[];
  module: readonly TranslationFieldSpec<ModuleField>[];
  lesson: readonly TranslationFieldSpec<LessonField>[];
  question: readonly TranslationFieldSpec<QuestionField>[];
  country: readonly TranslationFieldSpec<CountryField>[];
}

/**
 * The translatable fields of every kind of record, with the limits the API enforces. One place, so the forms, their
 * validation and the payloads agree on what a translation of a station or a lesson consists of.
 */
export function useTranslationFields(): TranslationFieldSets {
  const { t } = useTranslation(['common', 'admin']);

  return useMemo(
    () => ({
      profile: [
        { name: 'name', label: t('common:fields.name'), maxLength: FIELD_LIMITS.name, primary: true },
        { name: 'specialization', label: t('common:fields.specialization'), maxLength: FIELD_LIMITS.title },
        { name: 'description', label: t('common:fields.description'), maxLength: FIELD_LIMITS.description, multiline: true },
      ],
      category: [
        { name: 'name', label: t('common:fields.name'), maxLength: FIELD_LIMITS.name, primary: true },
        { name: 'description', label: t('common:fields.description'), maxLength: FIELD_LIMITS.summary, multiline: true, rows: 3 },
      ],
      name: [{ name: 'name', label: t('common:fields.name'), maxLength: FIELD_LIMITS.name, primary: true }],
      // The API stores the title of a banner as its name.
      banner: [
        { name: 'name', label: t('common:fields.title'), maxLength: FIELD_LIMITS.name, primary: true },
        { name: 'description', label: t('common:fields.description'), maxLength: FIELD_LIMITS.summary, multiline: true, rows: 3 },
      ],
      announcement: [{ name: 'text', label: t('admin:announcement.text'), maxLength: FIELD_LIMITS.announcement, primary: true, multiline: true, rows: 2 }],
      content: [
        { name: 'title', label: t('common:fields.title'), maxLength: FIELD_LIMITS.title, primary: true },
        { name: 'summary', label: t('common:fields.summary'), maxLength: FIELD_LIMITS.summary, multiline: true, rows: 3 },
        { name: 'body', label: t('common:fields.body'), maxLength: TRANSLATION_BODY_LIMIT, multiline: true, rows: 10 },
        { name: 'metaTitle', label: t('admin:content.metaTitle'), maxLength: FIELD_LIMITS.title },
        { name: 'metaKeywords', label: t('admin:content.metaKeywords'), maxLength: FIELD_LIMITS.keywords },
        { name: 'metaDescription', label: t('admin:content.metaDescription'), maxLength: FIELD_LIMITS.summary, multiline: true, rows: 2 },
      ],
      course: [
        { name: 'title', label: t('common:fields.title'), maxLength: FIELD_LIMITS.title, primary: true },
        { name: 'summary', label: t('common:fields.summary'), maxLength: FIELD_LIMITS.summary, multiline: true, rows: 3 },
        { name: 'description', label: t('common:fields.description'), maxLength: TRANSLATION_BODY_LIMIT, multiline: true, rows: 8 },
      ],
      module: [
        { name: 'title', label: t('common:fields.title'), maxLength: FIELD_LIMITS.title, primary: true },
        { name: 'description', label: t('common:fields.description'), maxLength: FIELD_LIMITS.description, multiline: true, rows: 3 },
      ],
      lesson: [
        { name: 'title', label: t('common:fields.title'), maxLength: FIELD_LIMITS.title, primary: true },
        { name: 'summary', label: t('common:fields.summary'), maxLength: FIELD_LIMITS.summary, multiline: true, rows: 3 },
        { name: 'body', label: t('common:fields.body'), maxLength: TRANSLATION_BODY_LIMIT, multiline: true, rows: 10 },
      ],
      question: [
        { name: 'subject', label: t('admin:questions.subject'), maxLength: FIELD_LIMITS.title, primary: true },
        { name: 'body', label: t('admin:questions.questionBody'), maxLength: FIELD_LIMITS.description, multiline: true, rows: 5 },
        { name: 'answerBody', label: t('admin:questions.answerBody'), maxLength: TRANSLATION_BODY_LIMIT, multiline: true, rows: 8 },
        { name: 'answerReferences', label: t('common:fields.references'), maxLength: FIELD_LIMITS.description, multiline: true, rows: 3 },
      ],
      country: [
        { name: 'name', label: t('common:fields.name'), maxLength: FIELD_LIMITS.countryName, primary: true },
        { name: 'intro', label: t('admin:countries.intro'), maxLength: FIELD_LIMITS.description, multiline: true, rows: 5 },
        { name: 'announcement', label: t('admin:countries.announcement'), maxLength: FIELD_LIMITS.announcement, multiline: true, rows: 2 },
      ],
    }),
    [t],
  );
}
