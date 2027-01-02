import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { CountrySelect } from '@/modules/countries';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { PLATFORM_NAMES } from '../constants/platforms';
import { useMainStations, useSaveStation } from '../hooks/useAdminStations';
import { SOCIAL_PLATFORMS, STATION_STATUSES } from '../types/station.types';
import type { AdminStation, SocialPlatform, StationCategory, StationLink } from '../types/station.types';

function linkValues(links: StationLink[] | undefined): Record<SocialPlatform, string> {
  const values = Object.fromEntries(SOCIAL_PLATFORMS.map((platform) => [platform, ''])) as Record<SocialPlatform, string>;

  for (const link of links ?? []) {
    values[link.platform] = link.url;
  }

  return values;
}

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
  const mainStations = useMainStations();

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
        parentStationId: rules.optionalId(),
        countryCode: z.string(),
        isVerified: z.boolean(),
        links: z.object(Object.fromEntries(SOCIAL_PLATFORMS.map((platform) => [platform, rules.optionalUrl()])) as Record<SocialPlatform, ReturnType<typeof rules.optionalUrl>>),
      }),
    [rules, messages, translationFields],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    setValue,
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
      parentStationId: station?.parentStationId ?? '',
      countryCode: station?.countryCode ?? '',
      isVerified: station?.isVerified ?? false,
      links: linkValues(station?.links),
    },
  });

  const [status, liveStreamUrl, nameAr, specializationAr, descriptionAr] = useWatch({
    control,
    name: ['status', 'liveStreamUrl', 'nameAr', 'specializationAr', 'descriptionAr'],
  });
  const liveWithoutStream = status === 'Live' && !liveStreamUrl.trim();
  const [parentStationId, isVisible] = useWatch({ control, name: ['parentStationId', 'isVisible'] });
  const hasSubchannels = (station?.subchannelCount ?? 0) > 0;
  const parentOptions = (mainStations.data ?? []).filter((candidate) => candidate.id !== station?.id).map((candidate) => ({ value: candidate.id, label: candidate.name }));
  const parent = (mainStations.data ?? []).find((candidate) => candidate.id === parentStationId);

  // A subchannel belongs to the category of its main channel; the API applies the same rule.
  useEffect(() => {
    if (parent) {
      setValue('categoryId', parent.categoryId, { shouldValidate: true });
    }
  }, [parent, setValue]);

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
          parentStationId: emptyToNull(values.parentStationId),
          countryCode: emptyToNull(values.countryCode),
          isVerified: values.isVerified,
          links: SOCIAL_PLATFORMS.filter((platform) => values.links[platform].trim() !== '').map((platform) => ({ platform, url: values.links[platform].trim() })),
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
              label={t('stations.parent')}
              placeholder={t('stations.parentNone')}
              options={parentOptions}
              disabled={hasSubchannels}
              hint={hasSubchannels ? t('stations.parentLocked') : t('stations.parentHint')}
              error={errors.parentStationId?.message}
              {...register('parentStationId')}
            />
            <SelectField
              label={t('common:fields.category')}
              required
              placeholder={t('common:fields.choose')}
              options={categories.map((category) => ({ value: category.id, label: category.name }))}
              disabled={Boolean(parent)}
              hint={parent ? t('stations.categoryFromParent') : undefined}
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
            <CountrySelect
              label={t('common:fields.country')}
              emptyLabel={t('common:fields.noCountry')}
              hint={t('stations.countryHint')}
              error={errors.countryCode?.message}
              {...register('countryCode')}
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
            <Controller
              control={control}
              name="logoUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('common:fields.logo')}
                  kind="Logo"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.logoUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <Controller
              control={control}
              name="coverImageUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('common:fields.coverImage')}
                  kind="Cover"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.coverImageUrl?.message}
                  className="sm:col-span-2"
                />
              )}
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
            <CheckboxField label={t('common:badges.verifiedChannel')} description={t('stations.verifiedHint')} className="sm:col-span-2" {...register('isVerified')} />
            {liveWithoutStream ? <FormNotice className="sm:col-span-2">{t('stations.liveWithoutStream')}</FormNotice> : null}
            {hasSubchannels && !isVisible ? <FormNotice className="sm:col-span-2">{t('stations.hidesSubchannels')}</FormNotice> : null}
          </FormSection>

          <FormSection title={t('stations.sections.links')}>
            <p className="text-base text-ink-muted sm:col-span-2">{t('stations.linksHint')}</p>
            {SOCIAL_PLATFORMS.map((platform) => (
              <TextField
                key={platform}
                label={platform === 'Website' ? t('stations.website') : PLATFORM_NAMES[platform]}
                type="url"
                dir="ltr"
                placeholder="https://"
                error={errors.links?.[platform]?.message}
                {...register(`links.${platform}`)}
              />
            ))}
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
