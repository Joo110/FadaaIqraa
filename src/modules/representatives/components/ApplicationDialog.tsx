import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { getLanguages } from '@/i18n/languages';
import { CountryLabel } from '@/modules/countries';
import { CountryMultiField } from '@/modules/countries/components/CountryMultiField';
import { DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, Dialog, DialogBody, DialogFooter, TextAreaField, TextField } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useApproveApplication, useReviewApplication } from '../hooks/useRepresentatives';
import type { AdminApplication, ApplicationStatus } from '../types/representative.types';

/** The most countries one representative covers; the API refuses more. */
export const MAX_COUNTRIES = 30;

export const APPLICATION_TONES: Record<ApplicationStatus, BadgeTone> = {
  Pending: 'amber',
  UnderReview: 'gold',
  Approved: 'green',
  Rejected: 'red',
  Suspended: 'red',
};

type Mode = 'read' | 'approve' | 'reject';

export interface ApplicationDialogProps {
  application: AdminApplication;
  canManage: boolean;
  onClose: () => void;
}

/** One application in full, with the decisions an administrator can take on it. */
export function ApplicationDialog({ application, canManage, onClose }: ApplicationDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const review = useReviewApplication();
  const approve = useApproveApplication();
  const [mode, setMode] = useState<Mode>('read');
  const open = application.status === 'Pending' || application.status === 'UnderReview';
  const busy = review.isPending || approve.isPending;

  const schema = useMemo(
    () =>
      z.object({
        note: rules.optionalText(FIELD_LIMITS.reason),
        roleTitle: rules.optionalText(FIELD_LIMITS.title),
        countryCodes: z.array(z.string()).min(1).max(MAX_COUNTRIES),
      }),
    [rules],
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
    defaultValues: { note: '', roleTitle: '', countryCodes: [application.countryCode] },
  });

  const languageNames = application.languages.map((code) => getLanguages().find((language) => language.backendCode === code.toLowerCase())?.nativeName ?? code);
  const text = (value: string | null) =>
    value ? (
      <span dir="auto" className="whitespace-pre-line">
        {value}
      </span>
    ) : (
      <span className="text-ink-muted">{t('common:state.notProvided')}</span>
    );

  const onDecide = handleSubmit((values) => {
    const options = { onSuccess: onClose, onError: (error: unknown) => applyFieldErrors(error, setError) };

    if (mode === 'approve') {
      approve.mutate({ id: application.id, request: { note: emptyToNull(values.note), roleTitle: emptyToNull(values.roleTitle), countryCodes: values.countryCodes } }, options);
    } else {
      review.mutate({ id: application.id, decision: 'reject', note: emptyToNull(values.note) }, options);
    }
  });

  return (
    <Dialog open onClose={onClose} title={t('representatives.application.title', { name: application.fullName })} size="lg">
      <form noValidate onSubmit={(event) => void onDecide(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={APPLICATION_TONES[application.status]}>{t(`representatives.applicationStatus.${application.status}`)}</Badge>
            <span className="text-sm text-ink-muted">{t('representatives.application.submittedAt', { date: format.dateTime(application.submittedAt) })}</span>
          </div>

          <FormNotice tone="info">{t('representatives.application.privacy')}</FormNotice>

          <DetailList
            items={[
              { label: t('representatives.application.account'), value: <bdi>{application.userName}</bdi> },
              { label: t('representatives.application.accountEmail'), value: <bdi dir="ltr">{application.userEmail}</bdi> },
              { label: t('common:fields.fullName'), value: <bdi>{application.fullName}</bdi> },
              { label: t('representatives.application.contactEmail'), value: <bdi dir="ltr">{application.email}</bdi> },
              { label: t('common:fields.country'), value: <CountryLabel code={application.countryCode} flagClassName="w-5" /> },
              { label: t('common:fields.city'), value: text(application.city) },
              { label: t('common:fields.phone'), value: application.phoneNumber ? <bdi dir="ltr">{application.phoneNumber}</bdi> : text(null) },
              { label: t('representatives.form.languages'), value: languageNames.length > 0 ? <bdi>{languageNames.join(' · ')}</bdi> : text(null) },
            ]}
          />
          <DetailList
            items={[
              { label: t('representatives.application.motivation'), value: text(application.motivation) },
              { label: t('representatives.application.background'), value: text(application.background) },
              { label: t('representatives.application.experience'), value: text(application.experience) },
              { label: t('representatives.application.contribution'), value: text(application.contribution) },
              {
                label: t('representatives.application.documents'),
                value: application.documentsUrl ? (
                  <a href={application.documentsUrl} target="_blank" rel="noopener noreferrer" dir="ltr" className="break-all font-semibold text-primary underline underline-offset-4">
                    {application.documentsUrl}
                  </a>
                ) : (
                  text(null)
                ),
              },
              ...(application.reviewNote ? [{ label: t('representatives.application.reviewNote'), value: text(application.reviewNote) }] : []),
              ...(application.reviewedAt ? [{ label: t('representatives.application.reviewedAt'), value: format.dateTime(application.reviewedAt) }] : []),
            ]}
          />

          {mode === 'approve' ? (
            <fieldset className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-mist/30 p-4">
              <legend className="px-1 text-lg font-bold text-primary">{t('representatives.application.approveTitle')}</legend>
              <p className="text-base text-ink-muted">{t('representatives.application.approveHint')}</p>
              <TextField
                label={t('representatives.form.roleTitle')}
                maxLength={FIELD_LIMITS.title}
                hint={t('representatives.form.roleTitleHint')}
                error={errors.roleTitle?.message}
                {...register('roleTitle')}
              />
              <Controller
                control={control}
                name="countryCodes"
                render={({ field }) => (
                  <CountryMultiField
                    legend={t('representatives.form.countries')}
                    hint={t('representatives.form.countriesHint')}
                    addLabel={t('representatives.form.addCountry')}
                    value={field.value}
                    onChange={field.onChange}
                    fixed={application.countryCode}
                    max={MAX_COUNTRIES}
                    error={errors.countryCodes?.message}
                  />
                )}
              />
              <TextAreaField label={t('representatives.application.note')} rows={3} maxLength={FIELD_LIMITS.reason} error={errors.note?.message} {...register('note')} />
            </fieldset>
          ) : null}

          {mode === 'reject' ? (
            <fieldset className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-mist/30 p-4">
              <legend className="px-1 text-lg font-bold text-primary">{t('representatives.application.rejectTitle')}</legend>
              <TextAreaField
                label={t('representatives.application.note')}
                rows={3}
                maxLength={FIELD_LIMITS.reason}
                hint={t('representatives.application.noteHint')}
                error={errors.note?.message}
                {...register('note')}
              />
            </fieldset>
          ) : null}
        </DialogBody>
        <DialogFooter>
          {mode === 'read' ? (
            <>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                {t('common:actions.close')}
              </Button>
              {canManage && open ? (
                <>
                  {application.status === 'Pending' ? (
                    <Button variant="outline" loading={review.isPending} onClick={() => review.mutate({ id: application.id, decision: 'review', note: null }, { onSuccess: onClose })}>
                      {t('representatives.application.startReview')}
                    </Button>
                  ) : null}
                  <Button variant="danger" disabled={busy} onClick={() => setMode('reject')}>
                    {t('representatives.application.reject')}
                  </Button>
                  <Button variant="primary" disabled={busy} onClick={() => setMode('approve')}>
                    {t('representatives.application.approve')}
                  </Button>
                </>
              ) : null}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setMode('read')} disabled={busy}>
                {t('common:actions.back')}
              </Button>
              <Button type="submit" variant={mode === 'approve' ? 'primary' : 'danger'} loading={busy}>
                {mode === 'approve' ? t('representatives.application.confirmApprove') : t('representatives.application.confirmReject')}
              </Button>
            </>
          )}
        </DialogFooter>
      </form>
    </Dialog>
  );
}
