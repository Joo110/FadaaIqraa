import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { languageAttributes } from '@/i18n/languages';
import { useAcademyOptions } from '@/modules/academies/hooks/useAdminAcademies';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { CourseField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, LinkButton, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveCourse } from '../hooks/useAdminCourses';
import { COURSE_LEVELS } from '../types/course.types';
import type { AdminCourse } from '../types/course.types';

const TRANSLATION_KEYS: readonly CourseField[] = ['title', 'summary', 'description'];

const PINNED_TRANSLATIONS: readonly string[] = ['ar', 'en'];

export interface CourseFormProps {
  course: AdminCourse | null;
  canManage: boolean;
  defaultAcademyId?: string;
  onSaved: (course: AdminCourse) => void;
}

function toFormValues(course: AdminCourse | null, defaultAcademyId: string) {
  return {
    title: course?.title ?? '',
    slug: course?.slug ?? '',
    summary: course?.summary ?? '',
    description: course?.description ?? '',
    translations: toTranslationFormValues(course?.translations, TRANSLATION_KEYS, course?.languageCode),
    thumbnailUrl: course?.thumbnailUrl ?? '',
    instructorName: course?.instructorName ?? '',
    level: course?.level ?? ('Beginner' as const),
    academyId: course?.academyId ?? defaultAcademyId,
    languageId: course?.languageId ?? '',
    isFeatured: course?.isFeatured ?? false,
    displayOrder: course?.displayOrder ?? 0,
  };
}

export function CourseForm({ course, canManage, defaultAcademyId = '', onSaved }: CourseFormProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().course;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveCourse();
  const academies = useAcademyOptions();
  const languages = useContentLanguages();

  const schema = useMemo(
    () =>
      z.object({
        title: rules.requiredText(FIELD_LIMITS.title),
        slug: rules.optionalSlug(),
        summary: rules.optionalText(FIELD_LIMITS.summary),
        description: z.string(),
        translations: translationsSchema(translationFields, messages),
        thumbnailUrl: rules.optionalUrl(),
        instructorName: rules.optionalText(FIELD_LIMITS.personName),
        level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
        academyId: rules.requiredId(),
        languageId: rules.requiredId(),
        isFeatured: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
      }),
    [rules, messages, translationFields, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(course, defaultAcademyId) });

  const defaultLanguageId = languages.data?.find((language) => language.isDefault)?.id ?? '';
  const [languageId, title, summary, description] = useWatch({ control, name: ['languageId', 'title', 'summary', 'description'] });

  // The main fields hold the text in the language of the course; every other language is a translation.
  const sourceLanguageCode = languages.data?.find((language) => language.id === languageId)?.code ?? course?.languageCode ?? '';
  const sourceText = languageAttributes(sourceLanguageCode);

  useEffect(() => {
    if (!course && defaultLanguageId && !getValues('languageId')) {
      setValue('languageId', defaultLanguageId);
    }
  }, [course, defaultLanguageId, getValues, setValue]);

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: course?.id ?? null,
        request: {
          academyId: values.academyId,
          languageId: values.languageId,
          title: values.title,
          slug: emptyToNull(values.slug),
          summary: emptyToNull(values.summary),
          description: emptyToNull(values.description),
          translations: toTranslationPayload(values.translations, TRANSLATION_KEYS),
          thumbnailUrl: emptyToNull(values.thumbnailUrl),
          instructorName: emptyToNull(values.instructorName),
          level: values.level,
          isFeatured: values.isFeatured,
          displayOrder: values.displayOrder,
        },
      },
      {
        onSuccess: (saved) => {
          reset(toFormValues(saved, defaultAcademyId));
          onSaved(saved);
        },
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)}>
      <AdminCard title={t('courses.detailsTitle')}>
        <fieldset disabled={!canManage} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <TextField
            label={t('common:fields.title')}
            required
            maxLength={FIELD_LIMITS.title}
            error={errors.title?.message}
            containerClassName="sm:col-span-2"
            {...sourceText}
            {...register('title')}
          />
          <SelectField
            label={t('common:fields.academy')}
            required
            placeholder={t('common:fields.choose')}
            options={(academies.data ?? []).map((academy) => ({ value: academy.id, label: academy.name }))}
            error={errors.academyId?.message}
            {...register('academyId')}
          />
          <SelectField
            label={t('common:fields.language')}
            required
            placeholder={t('common:fields.choose')}
            options={(languages.data ?? []).map((language) => ({ value: language.id, label: language.nativeName }))}
            error={errors.languageId?.message}
            {...register('languageId')}
          />
          <SelectField
            label={t('common:fields.level')}
            options={COURSE_LEVELS.map((value) => ({ value, label: t(`common:enums.courseLevel.${value}`) }))}
            error={errors.level?.message}
            {...register('level')}
          />
          <TextField label={t('courses.instructor')} maxLength={FIELD_LIMITS.personName} error={errors.instructorName?.message} {...register('instructorName')} />
          <TextField
            label={t('common:fields.slug')}
            dir="auto"
            maxLength={FIELD_LIMITS.slug}
            hint={t('content.slugHint')}
            error={errors.slug?.message}
            {...register('slug')}
          />
          <TextField
            label={t('common:fields.displayOrder')}
            type="number"
            inputMode="numeric"
            min={0}
            required
            error={errors.displayOrder?.message}
            {...register('displayOrder', { valueAsNumber: true })}
          />
          <Controller
            control={control}
            name="thumbnailUrl"
            render={({ field }) => (
              <ImageUploadField
                label={t('common:fields.thumbnail')}
                kind="Thumbnail"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.thumbnailUrl?.message}
                className="sm:col-span-2"
              />
            )}
          />
          <TextAreaField
            label={t('common:fields.summary')}
            rows={2}
            maxLength={FIELD_LIMITS.summary}
            error={errors.summary?.message}
            containerClassName="sm:col-span-2"
            {...sourceText}
            {...register('summary')}
          />
          <TextAreaField
            label={t('common:fields.description')}
            rows={6}
            error={errors.description?.message}
            containerClassName="sm:col-span-2"
            {...sourceText}
            {...register('description')}
          />
          <CheckboxField label={t('common:fields.featured')} description={t('courses.featuredHint')} className="sm:col-span-2" {...register('isFeatured')} />
          <TranslationsField
            control={control}
            name="translations"
            fields={translationFields}
            sourceLanguageCode={sourceLanguageCode}
            source={{ title, summary, description }}
            pinned={PINNED_TRANSLATIONS}
            className="border-t border-line pt-4 sm:col-span-2"
          />
        </fieldset>
        {canManage ? (
          <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
            {course ? null : (
              <LinkButton to="/admin/courses" variant="outline">
                {t('common:actions.cancel')}
              </LinkButton>
            )}
            <Button type="submit" variant="primary" loading={save.isPending} disabled={Boolean(course) && !isDirty}>
              {t('common:actions.save')}
            </Button>
          </div>
        ) : null}
      </AdminCard>
    </form>
  );
}
