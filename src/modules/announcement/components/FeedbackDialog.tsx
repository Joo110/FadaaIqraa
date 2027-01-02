import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { z } from 'zod';

import { useSession } from '@/modules/authentication';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSubmitFeedback } from '../hooks/useAnnouncement';
import { FEEDBACK_CATEGORIES, isFeedbackCategory } from '../types/announcement.types';

export const FEEDBACK_MESSAGE_MIN = 5;
export const FEEDBACK_MESSAGE_MAX = 2000;
/** The API keeps the page a message was written on only while its address is this short. */
const PAGE_PATH_MAX = 300;

/**
 * The form behind the feedback button: what kind of remark it is, the remark, and an address for an answer if the
 * visitor wants one. A member is known by their account, so they are not asked for an address.
 */
export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('common');
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const location = useLocation();
  const { status } = useSession();
  const submit = useSubmitFeedback();
  const [sent, setSent] = useState(false);
  const member = status === 'authenticated';

  const schema = useMemo(
    () =>
      z.object({
        category: z.string(),
        message: rules.requiredText(FEEDBACK_MESSAGE_MAX).refine((value) => value.trim().length >= FEEDBACK_MESSAGE_MIN, t('announcement.messageTooShort', { formatted: FEEDBACK_MESSAGE_MIN })),
        email: rules.optionalEmail(),
      }),
    [rules, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { category: 'Suggestion', message: '', email: '' } });

  const onSubmit = handleSubmit((values) => {
    const path = `${location.pathname}${location.search}`;

    submit.mutate(
      {
        category: isFeedbackCategory(values.category) ? values.category : 'Suggestion',
        message: values.message.trim(),
        email: member ? null : emptyToNull(values.email),
        pagePath: path.length <= PAGE_PATH_MAX ? path : location.pathname.slice(0, PAGE_PATH_MAX),
      },
      { onSuccess: () => setSent(true), onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  if (sent) {
    return (
      <Dialog open onClose={onClose} title={t('announcement.feedbackTitle')} size="sm">
        <DialogBody className="flex flex-col items-center gap-4 py-8 text-center">
          <CheckCircle2 aria-hidden="true" className="size-14 text-primary" />
          <p role="status" className="text-xl font-bold text-ink">
            {t('announcement.thanks')}
          </p>
          <p className="text-base text-ink-muted">{t('announcement.thanksHint')}</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="primary" onClick={onClose}>
            {t('actions.close')}
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={onClose} title={t('announcement.feedbackTitle')} description={t('announcement.feedbackHint')} size="md">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4">
          <SelectField
            label={t('announcement.category')}
            options={FEEDBACK_CATEGORIES.map((value) => ({ value, label: t(`announcement.categories.${value}`) }))}
            error={errors.category?.message}
            {...register('category')}
          />
          <TextAreaField label={t('announcement.message')} required rows={6} maxLength={FEEDBACK_MESSAGE_MAX} error={errors.message?.message} {...register('message')} />
          {member ? null : (
            <TextField
              label={t('announcement.email')}
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              maxLength={FIELD_LIMITS.email}
              hint={t('announcement.emailHint')}
              error={errors.email?.message}
              {...register('email')}
            />
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submit.isPending}>
            {t('actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={submit.isPending}>
            {t('actions.send')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
