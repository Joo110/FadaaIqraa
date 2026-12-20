import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveStation } from '../hooks/useAdminStations';
import { STATION_STATUSES } from '../types/station.types';
import type { AdminStation, StationCategory } from '../types/station.types';

export interface StationFormDialogProps {
  station: AdminStation | null;
  categories: StationCategory[];
  suggestedNumber: number;
  onClose: () => void;
}

export function StationFormDialog({ station, categories, suggestedNumber, onClose }: StationFormDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().profile;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveStation();

  const schema = useMemo(
    () =>
      z.object({
        number: rules.positiveInt(),
        slug: rules.slug(),
        nameAr: rules.requiredText(FIELD_LIMITS.name),
        specializationAr: rules.requiredText(FIELD_LIMITS.title),
        descriptionAr: rules.optionalText(FIELD_LIMITS.description),
        translations: translationsSchema(translationFields, messages),
        logoUrl: rules.optionalUrl(),
        coverImageUrl: rules.optionalUrl(),
        liveStreamUrl: rules.optionalUrl(),
        categoryId: rules.requiredId(),
        status: z.enum(['Planned', 'Live']),
        isVisible: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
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
      number: station?.number ?? suggestedNumber,
      slug: station?.slug ?? '',
      nameAr: station?.nameAr ?? '',
      specializationAr: station?.specializationAr ?? '',
      descriptionAr: station?.descriptionAr ?? '',
      translations: toTranslationFormValues(station?.translations, ['name', 'specialization', 'description'], 'ar'),
      logoUrl: station?.logoUrl ?? '',
      coverImageUrl: station?.coverImageUrl ?? '',
      liveStreamUrl: station?.liveStreamUrl ?? '',
      categoryId: station?.categoryId ?? '',
      status: station?.status ?? 'Planned',
      isVisible: station?.isVisible ?? true,
      displayOrder: station?.displayOrder ?? suggestedNumber,
    },
  });

  const [status, liveStreamUrl, nameAr, specializationAr, descriptionAr] = useWatch({
    control,
    name: ['status', 'liveStreamUrl', 'nameAr', 'specializationAr', 'descriptionAr'],
  });
  const liveWithoutStream = status === 'Live' && !liveStreamUrl.trim();

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: station?.id ?? null,
        request: {
          number: values.number,
          slug: values.slug,
          nameAr: values.nameAr,
          specializationAr: values.specializationAr,
          descriptionAr: emptyToNull(values.descriptionAr),
          translations: toTranslationPayload(values.translations, ['name', 'specialization', 'description']),
          logoUrl: emptyToNull(values.logoUrl),
          coverImageUrl: emptyToNull(values.coverImageUrl),
          liveStreamUrl: emptyToNull(values.liveStreamUrl),
          categoryId: values.categoryId,
          status: values.status,
          isVisible: values.isVisible,
          displayOrder: values.displayOrder,
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={station ? t('stations.edit') : t('stations.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('stations.sections.identity')}>
            <TextField label={t('common:fields.nameAr')} required maxLength={FIELD_LIMITS.name} error={errors.nameAr?.message} {...register('nameAr')} />
            <TextField
              label={t('common:fields.specializationAr')}
              required
              maxLength={FIELD_LIMITS.title}
              error={errors.specializationAr?.message}
              {...register('specializationAr')}
            />
            <TextField
              label={t('common:fields.number')}
              type="number"
              inputMode="numeric"
              min={1}
              required
              error={errors.number?.message}
              {...register('number', { valueAsNumber: true })}
            />
            <TextField
              label={t('common:fields.slug')}
              dir="ltr"
              required
              maxLength={FIELD_LIMITS.slug}
              hint={t('common:fields.slugHint')}
              error={errors.slug?.message}
              {...register('slug')}
            />
            <SelectField
              label={t('common:fields.category')}
              required
              placeholder={t('common:fields.choose')}
              options={categories.map((category) => ({ value: category.id, label: category.name }))}
              error={errors.categoryId?.message}
              {...register('categoryId')}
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
          </FormSection>

          <FormSection title={t('stations.sections.description')}>
            <TextAreaField
              label={t('common:fields.descriptionAr')}
              rows={4}
              maxLength={FIELD_LIMITS.description}
              error={errors.descriptionAr?.message}
              containerClassName="sm:col-span-2"
              {...register('descriptionAr')}
            />
          </FormSection>

          <TranslationsField
            control={control}
            name="translations"
            fields={translationFields}
            sourceLanguageCode="ar"
            source={{ name: nameAr, specialization: specializationAr, description: descriptionAr }}
          />

          <FormSection title={t('stations.sections.media')}>
            <TextField label={t('common:fields.logoUrl')} type="url" dir="ltr" hint={t('common:fields.urlHint')} error={errors.logoUrl?.message} {...register('logoUrl')} />
            <TextField
              label={t('common:fields.coverImageUrl')}
              type="url"
              dir="ltr"
              hint={t('common:fields.urlHint')}
              error={errors.coverImageUrl?.message}
              {...register('coverImageUrl')}
            />
            <TextField
              label={t('common:fields.liveStreamUrl')}
              type="url"
              dir="ltr"
              hint={t('stations.streamHint')}
              error={errors.liveStreamUrl?.message}
              containerClassName="sm:col-span-2"
              {...register('liveStreamUrl')}
            />
          </FormSection>

          <FormSection title={t('stations.sections.publishing')}>
            <SelectField
              label={t('common:fields.status')}
              options={STATION_STATUSES.map((value) => ({ value, label: t(`common:enums.stationStatus.${value}`) }))}
              error={errors.status?.message}
              {...register('status')}
            />
            <CheckboxField label={t('common:fields.visible')} description={t('stations.visibleHint')} className="self-end" {...register('isVisible')} />
            {liveWithoutStream ? <FormNotice className="sm:col-span-2">{t('stations.liveWithoutStream')}</FormNotice> : null}
          </FormSection>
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
