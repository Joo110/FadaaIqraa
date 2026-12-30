import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { ImageUploadField } from '@/modules/mediaLibrary';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveBanner } from '../hooks/useAdminHome';
import type { AdminHeroBanner } from '../types/home.types';

import { endsAfterStart, ScheduleFields } from './ScheduleFields';

export function HeroBannerDialog({ banner, onClose }: { banner: AdminHeroBanner | null; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().banner;
  const applyFieldErrors = useServerFieldErrors();
  const stations = useStationOptions();
  const save = useSaveBanner();

  const schema = useMemo(
    () =>
      z
        .object({
          titleAr: rules.requiredText(FIELD_LIMITS.name),
          descriptionAr: rules.optionalText(FIELD_LIMITS.summary),
          translations: translationsSchema(translationFields, messages),
          imageUrl: rules.optionalUrl(),
          stationId: rules.optionalId(),
          watchUrl: rules.optionalLink(),
          moreUrl: rules.optionalLink(),
          startsAt: z.string(),
          endsAt: z.string(),
          isActive: z.boolean(),
        })
        .refine((values) => endsAfterStart(values.startsAt, values.endsAt), { path: ['endsAt'], message: t('common:validation.endBeforeStart') }),
    [rules, messages, translationFields, t],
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
      titleAr: banner?.titleAr ?? '',
      descriptionAr: banner?.descriptionAr ?? '',
      translations: toTranslationFormValues(banner?.translations, ['name', 'description'], 'ar'),
      imageUrl: banner?.imageUrl ?? '',
      stationId: banner?.stationId ?? '',
      watchUrl: banner?.watchUrl ?? '',
      moreUrl: banner?.moreUrl ?? '',
      startsAt: toDateInputValue(banner?.startsAt),
      endsAt: toDateInputValue(banner?.endsAt),
      isActive: banner?.isActive ?? true,
    },
  });

  const [titleAr, descriptionAr] = useWatch({ control, name: ['titleAr', 'descriptionAr'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: banner?.id ?? null,
        request: {
          titleAr: values.titleAr,
          descriptionAr: emptyToNull(values.descriptionAr),
          imageUrl: emptyToNull(values.imageUrl),
          stationId: emptyToNull(values.stationId),
          watchUrl: emptyToNull(values.watchUrl),
          moreUrl: emptyToNull(values.moreUrl),
          startsAt: fromDateInputValue(values.startsAt),
          endsAt: fromDateInputValue(values.endsAt),
          isActive: values.isActive,
          translations: toTranslationPayload(values.translations, ['name', 'description']),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={banner ? t('home.banners.edit') : t('home.banners.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('home.banners.title')}>
            <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.name} error={errors.titleAr?.message} containerClassName="sm:col-span-2" {...register('titleAr')} />
            <TextAreaField
              label={t('common:fields.description')}
              rows={3}
              maxLength={FIELD_LIMITS.summary}
              error={errors.descriptionAr?.message}
              containerClassName="sm:col-span-2"
              {...register('descriptionAr')}
            />
            <Controller
              control={control}
              name="imageUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('home.banners.image')}
                  kind="Banner"
                  // The banner is drawn in a 16:9 frame, whatever shape the library keeps for its other banners.
                  aspect={16 / 9}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.imageUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: titleAr, description: descriptionAr }} />

          <FormSection title={t('home.banners.links')}>
            <SelectField
              label={t('home.banners.station')}
              placeholder={t('home.banners.stationNone')}
              options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
              hint={t('home.banners.stationHint')}
              error={errors.stationId?.message}
              containerClassName="sm:col-span-2"
              {...register('stationId')}
            />
            <TextField label={t('home.banners.watchUrl')} dir="ltr" placeholder="/stations/…" hint={t('home.banners.linkHint')} error={errors.watchUrl?.message} {...register('watchUrl')} />
            <TextField label={t('home.banners.moreUrl')} dir="ltr" placeholder="https://" error={errors.moreUrl?.message} {...register('moreUrl')} />
          </FormSection>

          <FormSection title={t('home.schedule.title')}>
            <ScheduleFields startsAt={register('startsAt')} endsAt={register('endsAt')} errors={errors} />
            <CheckboxField label={t('home.active')} description={t('home.activeHint')} className="sm:col-span-2" {...register('isActive')} />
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
