import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { languageAttributes } from '@/i18n/languages';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { ModuleField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, Dialog, DialogBody, DialogFooter, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveModule } from '../hooks/useAdminCourses';
import type { CourseModule } from '../types/course.types';

const TRANSLATION_KEYS: readonly ModuleField[] = ['title', 'description'];

const PINNED_TRANSLATIONS: readonly string[] = ['ar', 'en'];

export interface ModuleDialogProps {
  courseId: string;
  /** The language of the course: the main fields of the module are written in it. */
  languageCode: string;
  module: CourseModule | null;
  nextDisplayOrder: number;
  onClose: () => void;
}

export function ModuleDialog({ courseId, languageCode, module, nextDisplayOrder, onClose }: ModuleDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().module;
  const sourceText = languageAttributes(languageCode);
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveModule(courseId);

  const schema = useMemo(
    () =>
      z.object({
        title: rules.requiredText(FIELD_LIMITS.title),
        description: rules.optionalText(FIELD_LIMITS.description),
        displayOrder: rules.nonNegativeInt(),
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
      title: module?.title ?? '',
      description: module?.description ?? '',
      displayOrder: module?.displayOrder ?? nextDisplayOrder,
      translations: toTranslationFormValues(module?.translations, TRANSLATION_KEYS, languageCode),
    },
  });

  const [title, description] = useWatch({ control, name: ['title', 'description'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        moduleId: module?.id ?? null,
        request: {
          title: values.title,
          description: emptyToNull(values.description),
          displayOrder: values.displayOrder,
          translations: toTranslationPayload(values.translations, TRANSLATION_KEYS),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={module ? t('courses.editModule') : t('courses.addModule')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-4">
          <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.title} error={errors.title?.message} {...sourceText} {...register('title')} />
          <TextAreaField
            label={t('common:fields.description')}
            rows={3}
            maxLength={FIELD_LIMITS.description}
            error={errors.description?.message}
            {...sourceText}
            {...register('description')}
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
          <TranslationsField
            control={control}
            name="translations"
            fields={translationFields}
            sourceLanguageCode={languageCode}
            source={{ title, description }}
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
    </Dialog>
  );
}
