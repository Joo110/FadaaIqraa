import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AdminCard } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { QuestionField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages } from '@/shared/hooks/useValidationRules';
import { Button } from '@/shared/ui';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';

import { useSaveQuestionTranslations } from '../hooks/useAdminQuestions';
import type { AdminQuestion } from '../types/question.types';

const TRANSLATION_KEYS: readonly QuestionField[] = ['subject', 'body', 'answerBody', 'answerReferences'];

const PINNED_TRANSLATIONS: readonly string[] = ['ar', 'en'];

/**
 * The translations of a question and its answer. A question is written by a visitor in one language and answered in
 * that language; here an editor adds the other languages, so the published archive can be read in each of them.
 */
export function QuestionTranslationsPanel({ question }: { question: AdminQuestion }) {
  const { t } = useTranslation(['admin', 'common']);
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().question;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveQuestionTranslations(question.id);

  const schema = useMemo(() => z.object({ translations: translationsSchema(translationFields, messages) }), [translationFields, messages]);

  type FormValues = z.infer<typeof schema>;

  const {
    control,
    handleSubmit,
    setError,
    reset,
    formState: { isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { translations: toTranslationFormValues(question.translations, TRANSLATION_KEYS, question.languageCode) },
  });

  if (!question.answer) {
    return (
      <AdminCard title={t('common:translations.title')}>
        <FormNotice tone="info">{t('questions.translationsNeedAnswer')}</FormNotice>
      </AdminCard>
    );
  }

  const onSubmit = handleSubmit((values) => {
    save.mutate(toTranslationPayload(values.translations, TRANSLATION_KEYS), {
      onSuccess: (saved) =>
        reset({ translations: saved.translations ? toTranslationFormValues(saved.translations, TRANSLATION_KEYS, saved.languageCode) : values.translations }),
      onError: (error) => applyFieldErrors(error, setError),
    });
  });

  return (
    <AdminCard>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        <TranslationsField
          control={control}
          name="translations"
          fields={translationFields}
          sourceLanguageCode={question.languageCode}
          source={{ subject: question.subject, body: question.body, answerBody: question.answer.body, answerReferences: question.answer.references }}
          pinned={PINNED_TRANSLATIONS}
          description={t('questions.translationsHint')}
        />
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!isDirty}>
            {t('questions.saveTranslations')}
          </Button>
        </div>
      </form>
    </AdminCard>
  );
}
