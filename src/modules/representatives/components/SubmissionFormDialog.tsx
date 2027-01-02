import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { findLanguage } from '@/i18n/languages';
import { useContentCategories } from '@/modules/content';
import { CountrySelect } from '@/modules/countries';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { useAllStations } from '@/modules/stations/hooks/useStations';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { FIELD_LIMITS, toNullableNumber } from '@/shared/utils/validation';

import { useSaveSubmission } from '../hooks/useRepresentatives';
import { SUBMISSION_TYPES } from '../types/representative.types';
import type { MyRepresentative, Submission, SubmissionType } from '../types/representative.types';

/** The kinds that are something to watch or listen to: a link to the recording belongs to them. */
const MEDIA_TYPES: readonly SubmissionType[] = ['Video', 'Audio', 'Documentary'];
const BODY_LENGTH = 20_000;

export interface SubmissionFormDialogProps {
  representative: MyRepresentative;
  /** The draft to change; `null` starts a new one. */
  submission: Submission | null;
  onClose: () => void;
}

/** Where a representative writes a draft for one of their countries. Publishing stays with the administration. */
export function SubmissionFormDialog({ representative, submission, onClose }: SubmissionFormDialogProps) {
  const { t, i18n } = useTranslation(['directory', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveSubmission();
  const stations = useAllStations();
  const languages = useContentLanguages();

  const schema = useMemo(
    () =>
      z
        .object({
          title: rules.requiredText(FIELD_LIMITS.title),
          type: z.enum(SUBMISSION_TYPES),
          countryCode: rules.requiredId(),
          stationId: rules.requiredId(),
          languageId: rules.requiredId(),
          categoryId: rules.optionalId(),
          summary: rules.optionalText(FIELD_LIMITS.summary),
          body: rules.optionalText(BODY_LENGTH),
          thumbnailUrl: rules.optionalUrl(),
          mediaUrl: rules.optionalUrl(),
          durationMinutes: rules.optionalNonNegativeInt(),
          startsAt: z.string(),
          endsAt: z.string(),
          location: rules.optionalText(FIELD_LIMITS.reference),
        })
        .refine((values) => !MEDIA_TYPES.includes(values.type) || values.mediaUrl !== '', { path: ['mediaUrl'], message: t('common:validation.required') })
        .refine((values) => values.type !== 'Event' || values.startsAt !== '', { path: ['startsAt'], message: t('common:validation.required') })
        .refine((values) => !values.startsAt || !values.endsAt || new Date(values.endsAt) >= new Date(values.startsAt), {
          path: ['endsAt'],
          message: t('common:validation.endBeforeStart'),
        }),
    [rules, t],
  );

  type FormValues = z.infer<typeof schema>;

  const activeLanguages = (languages.data ?? []).filter((language) => language.isActive || language.id === submission?.languageId);
  const interfaceCode = findLanguage(i18n.language).backendCode;
  const suggestedLanguageId = (activeLanguages.find((language) => language.code === interfaceCode) ?? activeLanguages.find((language) => language.isDefault))?.id ?? '';

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: submission?.title ?? '',
      type: submission?.type ?? 'Article',
      countryCode: submission?.countryCode ?? representative.countryCode,
      stationId: submission?.stationId ?? '',
      languageId: submission?.languageId ?? '',
      categoryId: submission?.categoryId ?? '',
      summary: submission?.summary ?? '',
      body: submission?.body ?? '',
      thumbnailUrl: submission?.thumbnailUrl ?? '',
      mediaUrl: submission?.mediaUrl ?? '',
      durationMinutes: submission?.durationSeconds ? Math.round(submission.durationSeconds / 60) : null,
      startsAt: toDateInputValue(submission?.startsAt),
      endsAt: toDateInputValue(submission?.endsAt),
      location: submission?.location ?? '',
    },
  });

  // A new draft starts in the language the representative reads the site in, once the list of languages has arrived.
  useEffect(() => {
    if (!submission && suggestedLanguageId && !getValues('languageId')) {
      setValue('languageId', suggestedLanguageId);
    }
  }, [submission, suggestedLanguageId, getValues, setValue]);

  const [type, stationId] = useWatch({ control, name: ['type', 'stationId'] });
  const categories = useContentCategories(stationId || undefined);
  const isEvent = type === 'Event';
  const hasMedia = MEDIA_TYPES.includes(type);

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: submission?.id ?? null,
        request: {
          title: values.title,
          type: values.type,
          summary: emptyToNull(values.summary),
          body: emptyToNull(values.body),
          countryCode: values.countryCode,
          stationId: values.stationId,
          languageId: values.languageId,
          categoryId: emptyToNull(values.categoryId),
          thumbnailUrl: emptyToNull(values.thumbnailUrl),
          mediaUrl: emptyToNull(values.mediaUrl),
          durationSeconds: hasMedia && values.durationMinutes !== null ? values.durationMinutes * 60 : null,
          startsAt: isEvent ? fromDateInputValue(values.startsAt) : null,
          endsAt: isEvent ? fromDateInputValue(values.endsAt) : null,
          location: isEvent ? emptyToNull(values.location) : null,
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={submission ? t('representatives.workspace.edit') : t('representatives.workspace.new')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-5">
          <FormNotice tone="info">{t('representatives.workspace.form.notice')}</FormNotice>
          <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.title} error={errors.title?.message} {...register('title')} />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              label={t('representatives.workspace.form.kind')}
              required
              options={SUBMISSION_TYPES.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
              error={errors.type?.message}
              {...register('type')}
            />
            <CountrySelect label={t('common:fields.country')} required only={representative.countryCodes} error={errors.countryCode?.message} {...register('countryCode')} />
            <SelectField
              label={t('representatives.workspace.form.channel')}
              required
              placeholder={t('common:fields.choose')}
              hint={t('representatives.workspace.form.channelHint')}
              options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
              error={errors.stationId?.message}
              {...register('stationId')}
            />
            <SelectField
              label={t('common:fields.language')}
              required
              placeholder={submission ? undefined : t('common:fields.choose')}
              options={activeLanguages.map((language) => ({ value: language.id, label: language.nativeName }))}
              error={errors.languageId?.message}
              {...register('languageId')}
            />
            <SelectField
              label={t('common:fields.section')}
              placeholder={t('common:fields.none')}
              options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
              error={errors.categoryId?.message}
              {...register('categoryId')}
            />
          </div>
          <TextAreaField label={t('common:fields.summary')} rows={3} maxLength={FIELD_LIMITS.summary} error={errors.summary?.message} {...register('summary')} />
          <TextAreaField label={t('common:fields.body')} rows={10} maxLength={BODY_LENGTH} error={errors.body?.message} {...register('body')} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label={t('representatives.workspace.form.thumbnail')}
              type="url"
              dir="ltr"
              placeholder="https://"
              error={errors.thumbnailUrl?.message}
              {...register('thumbnailUrl')}
            />
            {hasMedia ? (
              <>
                <TextField
                  label={t('representatives.workspace.form.media')}
                  type="url"
                  dir="ltr"
                  required
                  placeholder="https://"
                  hint={t('representatives.workspace.form.mediaHint')}
                  error={errors.mediaUrl?.message}
                  {...register('mediaUrl')}
                />
                <TextField
                  label={t('representatives.workspace.form.minutes')}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  error={errors.durationMinutes?.message}
                  {...register('durationMinutes', { setValueAs: toNullableNumber })}
                />
              </>
            ) : null}
            {isEvent ? (
              <>
                <TextField label={t('common:fields.startsAt')} type="datetime-local" required error={errors.startsAt?.message} {...register('startsAt')} />
                <TextField label={t('common:fields.endsAt')} type="datetime-local" error={errors.endsAt?.message} {...register('endsAt')} />
                <TextField
                  label={t('common:fields.location')}
                  maxLength={FIELD_LIMITS.reference}
                  error={errors.location?.message}
                  containerClassName="sm:col-span-2"
                  {...register('location')}
                />
              </>
            ) : null}
          </div>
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
