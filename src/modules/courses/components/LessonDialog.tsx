import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { languageAttributes } from '@/i18n/languages';
import { FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { LessonField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, ErrorState, IconButton, PageLoader, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS, toNullableNumber } from '@/shared/utils/validation';

import { useAdminLesson, useSaveLesson } from '../hooks/useAdminCourses';
import { LESSON_TYPES, MAX_LESSON_MATERIALS } from '../types/course.types';
import type { Lesson, LessonType } from '../types/course.types';

const TRANSLATION_KEYS: readonly LessonField[] = ['title', 'summary', 'body'];

const PINNED_TRANSLATIONS: readonly string[] = ['ar', 'en'];

export interface LessonDialogProps {
  moduleId: string;
  /** The language of the course: the main fields of the lesson are written in it. */
  languageCode: string;
  lessonId: string | null;
  nextDisplayOrder: number;
  onClose: () => void;
}

const PUBLISH_HINT_KEYS: Record<LessonType, 'mediaHint' | 'bodyHint' | 'scheduleHint'> = {
  Video: 'mediaHint',
  Audio: 'mediaHint',
  Text: 'bodyHint',
  LiveSession: 'scheduleHint',
};

interface LessonFormProps {
  moduleId: string;
  languageCode: string;
  lesson: Lesson | null;
  nextDisplayOrder: number;
  onClose: () => void;
}

function LessonForm({ moduleId, languageCode, lesson, nextDisplayOrder, onClose }: LessonFormProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().lesson;
  const sourceLanguageCode = lesson?.languageCode ?? languageCode;
  const sourceText = languageAttributes(sourceLanguageCode);
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveLesson();

  const schema = useMemo(
    () =>
      z.object({
        title: rules.requiredText(FIELD_LIMITS.title),
        summary: rules.optionalText(FIELD_LIMITS.summary),
        type: z.enum(['Video', 'Audio', 'Text', 'LiveSession']),
        mediaUrl: rules.optionalUrl(),
        body: z.string(),
        durationMinutes: rules.optionalNonNegativeInt(),
        scheduledAt: z.string(),
        displayOrder: rules.nonNegativeInt(),
        isFreePreview: z.boolean(),
        materials: z.array(z.object({ title: rules.requiredText(FIELD_LIMITS.title), url: rules.requiredUrl() })).max(MAX_LESSON_MATERIALS),
        translations: translationsSchema(translationFields, messages),
      }),
    [rules, messages, translationFields],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: lesson?.title ?? '',
      summary: lesson?.summary ?? '',
      type: lesson?.type ?? 'Video',
      mediaUrl: lesson?.mediaUrl ?? '',
      body: lesson?.body ?? '',
      durationMinutes: lesson?.durationMinutes ?? null,
      scheduledAt: toDateInputValue(lesson?.scheduledAt),
      displayOrder: lesson?.displayOrder ?? nextDisplayOrder,
      isFreePreview: lesson?.isFreePreview ?? false,
      materials: lesson?.materials.map((material) => ({ title: material.title, url: material.url })) ?? [],
      translations: toTranslationFormValues(lesson?.translations, TRANSLATION_KEYS, sourceLanguageCode),
    },
  });

  const materials = useFieldArray({ control, name: 'materials' });
  const [type, title, summary, body] = useWatch({ control, name: ['type', 'title', 'summary', 'body'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        moduleId,
        lessonId: lesson?.id ?? null,
        request: {
          title: values.title,
          summary: emptyToNull(values.summary),
          type: values.type,
          mediaUrl: emptyToNull(values.mediaUrl),
          body: emptyToNull(values.body),
          durationMinutes: values.durationMinutes,
          scheduledAt: fromDateInputValue(values.scheduledAt),
          displayOrder: values.displayOrder,
          isFreePreview: values.isFreePreview,
          materials: values.materials,
          translations: toTranslationPayload(values.translations, TRANSLATION_KEYS),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-8">
        <FormSection title={t('courses.lessonBasics')}>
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
            label={t('common:fields.type')}
            options={LESSON_TYPES.map((value) => ({ value, label: t(`common:enums.lessonType.${value}`) }))}
            hint={t(`courses.${PUBLISH_HINT_KEYS[type]}`)}
            error={errors.type?.message}
            {...register('type')}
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
          <TextAreaField
            label={t('common:fields.summary')}
            rows={2}
            maxLength={FIELD_LIMITS.summary}
            error={errors.summary?.message}
            containerClassName="sm:col-span-2"
            {...sourceText}
            {...register('summary')}
          />
        </FormSection>

        <FormSection title={t('courses.lessonContent')}>
          <TextField
            label={t('common:fields.mediaUrl')}
            type="url"
            dir="ltr"
            hint={t('common:fields.urlHint')}
            error={errors.mediaUrl?.message}
            containerClassName="sm:col-span-2"
            {...register('mediaUrl')}
          />
          <TextField
            label={t('courses.durationMinutes')}
            type="number"
            inputMode="numeric"
            min={0}
            error={errors.durationMinutes?.message}
            {...register('durationMinutes', { setValueAs: toNullableNumber })}
          />
          <TextField label={t('courses.scheduledAt')} type="datetime-local" error={errors.scheduledAt?.message} {...register('scheduledAt')} />
          <TextAreaField
            label={t('common:fields.body')}
            rows={6}
            error={errors.body?.message}
            containerClassName="sm:col-span-2"
            {...sourceText}
            {...register('body')}
          />
          <CheckboxField label={t('courses.freePreview')} description={t('courses.freePreviewHint')} className="sm:col-span-2" {...register('isFreePreview')} />
        </FormSection>

        <FormSection title={t('courses.materials')} className="sm:grid-cols-1">
          {materials.fields.length === 0 ? <p className="text-base text-ink-muted">{t('courses.noMaterials')}</p> : null}
          {materials.fields.map((field, index) => (
            <div key={field.id} className="grid gap-3 rounded-xl border border-line bg-mist/40 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-start">
              <TextField
                label={t('common:fields.title')}
                required
                maxLength={FIELD_LIMITS.title}
                error={errors.materials?.[index]?.title?.message}
                {...register(`materials.${index}.title`)}
              />
              <TextField label={t('courses.materialUrl')} type="url" dir="ltr" required error={errors.materials?.[index]?.url?.message} {...register(`materials.${index}.url`)} />
              <IconButton label={t('common:actions.delete')} tone="danger" className="sm:mt-7" onClick={() => materials.remove(index)}>
                <Trash2 aria-hidden="true" className="size-5" />
              </IconButton>
            </div>
          ))}
          <div>
            <Button
              variant="outline"
              size="sm"
              icon={<Plus aria-hidden="true" className="size-4" />}
              disabled={materials.fields.length >= MAX_LESSON_MATERIALS}
              onClick={() => materials.append({ title: '', url: '' })}
            >
              {t('courses.addMaterial')}
            </Button>
          </div>
        </FormSection>

        <TranslationsField
          control={control}
          name="translations"
          fields={translationFields}
          sourceLanguageCode={sourceLanguageCode}
          source={{ title, summary, body }}
          pinned={PINNED_TRANSLATIONS}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={save.isPending}>
          {t('common:actions.cancel')}
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          {t('common:actions.save')}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function LessonDialog({ moduleId, languageCode, lessonId, nextDisplayOrder, onClose }: LessonDialogProps) {
  const { t } = useTranslation('admin');
  const lesson = useAdminLesson(lessonId);

  return (
    <Dialog open onClose={onClose} title={lessonId ? t('courses.editLesson') : t('courses.addLesson')} size="lg">
      {lessonId && lesson.isPending ? (
        <DialogBody>
          <PageLoader />
        </DialogBody>
      ) : lessonId && lesson.isError ? (
        <DialogBody>
          <ErrorState error={lesson.error} onRetry={() => void lesson.refetch()} />
        </DialogBody>
      ) : (
        <LessonForm
          moduleId={moduleId}
          languageCode={languageCode}
          lesson={lessonId ? (lesson.data ?? null) : null}
          nextDisplayOrder={nextDisplayOrder}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
