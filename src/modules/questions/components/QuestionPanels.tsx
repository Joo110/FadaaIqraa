import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { languageAttributes } from '@/i18n/languages';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { useAnswererCandidates } from '@/modules/users/hooks/useAdminUsers';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField } from '@/shared/ui';
import type { SelectOption } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useAnswerQuestion, useAssignQuestion, useClassifyQuestion, useRejectQuestion } from '../hooks/useAdminQuestions';
import { useQuestionCategories } from '../hooks/useQuestions';
import type { AdminQuestion } from '../types/question.types';

const ANSWER_MAX_LENGTH = 20000;

export function AnswerPanel({ question }: { question: AdminQuestion }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const answer = useAnswerQuestion(question.id);

  const schema = useMemo(
    () =>
      z.object({
        body: rules.requiredText(ANSWER_MAX_LENGTH),
        references: rules.optionalText(FIELD_LIMITS.description),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { body: question.answer?.body ?? '', references: question.answer?.references ?? '' },
  });

  const onSubmit = handleSubmit((values) => {
    answer.mutate(
      { body: values.body, references: emptyToNull(values.references) },
      {
        onSuccess: (saved) => reset({ body: saved.answer?.body ?? '', references: saved.answer?.references ?? '' }),
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <AdminCard title={question.answer ? t('questions.reviseAnswer') : t('questions.writeAnswer')}>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        <FormNotice tone="info">{t('questions.answerNotice')}</FormNotice>
        <TextAreaField
          label={t('questions.answerBody')}
          required
          rows={10}
          {...languageAttributes(question.languageCode)}
          maxLength={ANSWER_MAX_LENGTH}
          error={errors.body?.message}
          {...register('body')}
        />
        <TextAreaField
          label={t('common:fields.references')}
          rows={3}
          {...languageAttributes(question.languageCode)}
          maxLength={FIELD_LIMITS.description}
          error={errors.references?.message}
          {...register('references')}
        />
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={answer.isPending} disabled={!isDirty}>
            {t('questions.saveAnswer')}
          </Button>
        </div>
      </form>
    </AdminCard>
  );
}

export function ClassificationPanel({ question }: { question: AdminQuestion }) {
  const { t } = useTranslation(['admin', 'common']);
  const categories = useQuestionCategories();
  const languages = useContentLanguages();
  const classify = useClassifyQuestion(question.id);
  const [categoryId, setCategoryId] = useState(question.categoryId ?? '');
  const [languageCode, setLanguageCode] = useState(question.languageCode);

  const categoryOptions: SelectOption[] = (categories.data ?? []).map((category) => ({ value: category.id, label: category.name }));

  if (question.categoryId && question.categoryNameAr && !categoryOptions.some((option) => option.value === question.categoryId)) {
    categoryOptions.push({ value: question.categoryId, label: question.categoryNameAr });
  }

  const languageOptions: SelectOption[] = (languages.data ?? []).map((language) => ({ value: language.code, label: language.nativeName }));

  if (!languageOptions.some((option) => option.value === question.languageCode)) {
    languageOptions.push({ value: question.languageCode, label: question.languageCode });
  }

  const changed = categoryId !== (question.categoryId ?? '') || languageCode !== question.languageCode;

  return (
    <AdminCard title={t('questions.classification')}>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={t('common:fields.category')}
          placeholder={t('common:fields.none')}
          options={categoryOptions}
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        />
        <SelectField label={t('common:fields.language')} options={languageOptions} value={languageCode} onChange={(event) => setLanguageCode(event.target.value)} />
      </div>
      <div className="flex justify-end">
        <Button variant="outline" loading={classify.isPending} disabled={!changed} onClick={() => classify.mutate({ categoryId: emptyToNull(categoryId), languageCode })}>
          {t('common:actions.save')}
        </Button>
      </div>
    </AdminCard>
  );
}

export function AssignmentPanel({ question }: { question: AdminQuestion }) {
  const { t } = useTranslation(['admin', 'common']);
  const assign = useAssignQuestion(question.id);
  const { canListUsers, candidates, isPending } = useAnswererCandidates(true);
  const [userId, setUserId] = useState(question.assignedToUserId ?? '');
  const options: SelectOption[] = candidates.map((user) => ({ value: user.id, label: user.fullName }));

  if (question.assignedToUserId && question.assignedToFullName && !options.some((option) => option.value === question.assignedToUserId)) {
    options.push({ value: question.assignedToUserId, label: question.assignedToFullName });
  }

  return (
    <AdminCard title={t('questions.assignment')}>
      {canListUsers ? (
        <>
          <SelectField
            label={t('questions.assignedTo')}
            placeholder={t('questions.unassigned')}
            options={options}
            value={userId}
            disabled={isPending}
            hint={t('questions.assignmentHint')}
            onChange={(event) => setUserId(event.target.value)}
          />
          <div className="flex justify-end">
            <Button variant="outline" loading={assign.isPending} disabled={!userId || userId === question.assignedToUserId} onClick={() => assign.mutate(userId)}>
              {t('questions.assign')}
            </Button>
          </div>
        </>
      ) : (
        <FormNotice tone="info">{t('questions.assignmentNeedsUsers')}</FormNotice>
      )}
    </AdminCard>
  );
}

export function RejectDialog({ question, onClose }: { question: AdminQuestion; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const reject = useRejectQuestion(question.id);

  const schema = useMemo(() => z.object({ reason: rules.requiredText(FIELD_LIMITS.reason) }), [rules]);

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { reason: '' } });

  const onSubmit = handleSubmit((values) => {
    reject.mutate(values.reason, { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) });
  });

  return (
    <Dialog open onClose={onClose} title={t('questions.rejectTitle')} description={t('questions.rejectHint')}>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <TextAreaField
            label={t('questions.rejectReason')}
            required
            rows={4}
            dir="auto"
            maxLength={FIELD_LIMITS.reason}
            error={errors.reason?.message}
            {...register('reason')}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={reject.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="danger" loading={reject.isPending}>
            {t('questions.reject')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
