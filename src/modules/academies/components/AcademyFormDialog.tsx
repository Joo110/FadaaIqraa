import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { CountrySelect } from '@/modules/countries';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveAcademy } from '../hooks/useAdminAcademies';
import type { AdminAcademy } from '../types/academy.types';

export interface AcademyFormDialogProps {
  academy: AdminAcademy | null;
  suggestedNumber: number;
  onClose: () => void;
}

export function AcademyFormDialog({ academy, suggestedNumber, onClose }: AcademyFormDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().profile;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveAcademy();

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
        isVisible: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
        countryCode: z.string(),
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
      number: academy?.number ?? suggestedNumber,
      slug: academy?.slug ?? '',
      nameAr: academy?.nameAr ?? '',
      specializationAr: academy?.specializationAr ?? '',
      descriptionAr: academy?.descriptionAr ?? '',
      translations: toTranslationFormValues(academy?.translations, ['name', 'specialization', 'description'], 'ar'),
      logoUrl: academy?.logoUrl ?? '',
      coverImageUrl: academy?.coverImageUrl ?? '',
      isVisible: academy?.isVisible ?? true,
      displayOrder: academy?.displayOrder ?? suggestedNumber,
      countryCode: academy?.countryCode ?? '',
    },
  });

  const [nameAr, specializationAr, descriptionAr] = useWatch({ control, name: ['nameAr', 'specializationAr', 'descriptionAr'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: academy?.id ?? null,
        request: {
          number: values.number,
          slug: values.slug,
          nameAr: values.nameAr,
          specializationAr: values.specializationAr,
          descriptionAr: emptyToNull(values.descriptionAr),
          translations: toTranslationPayload(values.translations, ['name', 'specialization', 'description']),
          logoUrl: emptyToNull(values.logoUrl),
          coverImageUrl: emptyToNull(values.coverImageUrl),
          isVisible: values.isVisible,
          displayOrder: values.displayOrder,
          countryCode: emptyToNull(values.countryCode),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={academy ? t('academies.edit') : t('academies.add')} size="lg">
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
            <CountrySelect
              label={t('common:fields.country')}
              emptyLabel={t('common:fields.noCountry')}
              hint={t('academies.countryHint')}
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
          <FormSection title={t('academies.presentation')}>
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
              label={t('common:fields.displayOrder')}
              type="number"
              inputMode="numeric"
              min={0}
              required
              error={errors.displayOrder?.message}
              {...register('displayOrder', { valueAsNumber: true })}
            />
            <CheckboxField label={t('common:fields.visible')} description={t('academies.visibleHint')} className="self-end" {...register('isVisible')} />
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
