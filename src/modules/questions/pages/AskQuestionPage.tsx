import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { findLanguage } from '@/i18n/languages';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, LinkButton, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useQuestionCategories, useSubmitQuestion } from '../hooks/useQuestions';

export function AskQuestionPage() {
  const { t, i18n } = useTranslation(['questions', 'navigation', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const navigate = useNavigate();
  const categories = useQuestionCategories();
  const languages = useContentLanguages();
  const submit = useSubmitQuestion();

  const schema = useMemo(
    () =>
      z.object({
        subject: rules.requiredText(FIELD_LIMITS.title),
        body: rules.requiredText(FIELD_LIMITS.description),
        categoryId: rules.optionalId(),
        languageCode: rules.optionalId(),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const uiBackendCode = findLanguage(i18n.language).backendCode;
  const activeLanguages = (languages.data ?? []).filter((language) => language.isActive);
  const preferredCode = activeLanguages.some((language) => language.code === uiBackendCode) ? uiBackendCode : '';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { subject: '', body: '', categoryId: '', languageCode: '' },
  });

  const onSubmit = handleSubmit((values) => {
    submit.mutate(
      {
        subject: values.subject,
        body: values.body,
        categoryId: emptyToNull(values.categoryId),
        languageCode: emptyToNull(values.languageCode) ?? emptyToNull(preferredCode),
      },
      {
        onSuccess: () => navigate('/account/questions'),
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <>
      <Seo title={t('ask')} noIndex />
      <PageHero
        title={t('ask')}
        subtitle={t('form.intro')}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.questions'), to: '/questions' },
          { label: t('ask') },
        ]}
      />
      <div className="container-page max-w-3xl py-10 sm:py-14">
        <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
          <TextField label={t('form.subject')} required maxLength={FIELD_LIMITS.title} error={errors.subject?.message} {...register('subject')} />
          <TextAreaField label={t('form.body')} required rows={8} maxLength={FIELD_LIMITS.description} error={errors.body?.message} {...register('body')} />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              label={t('common:fields.category')}
              placeholder={t('form.categoryPlaceholder')}
              options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
              error={errors.categoryId?.message}
              {...register('categoryId')}
            />
            <SelectField
              label={t('common:fields.language')}
              placeholder={t('form.languageAuto')}
              hint={t('form.languageHint')}
              options={activeLanguages.map((language) => ({ value: language.code, label: language.nativeName }))}
              error={errors.languageCode?.message}
              {...register('languageCode')}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <LinkButton to="/questions" variant="ghost">
              {t('common:actions.cancel')}
            </LinkButton>
            <Button type="submit" variant="primary" loading={submit.isPending}>
              {t('common:actions.send')}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
