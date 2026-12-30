import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { ImageUploadField } from '@/modules/mediaLibrary';
import type { StationOption } from '@/modules/stations/hooks/useAdminStations';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { CategoryField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import type { TranslationFieldSpec } from '@/shared/types/translations';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveCategory } from '../hooks/useAdminCategories';
import type { CategoryKind, CategoryRecord } from '../types/category.types';

export interface CategoryFormDialogProps {
  kind: CategoryKind;
  category: CategoryRecord | null;
  stations: StationOption[];
  defaultStationId: string;
  nextDisplayOrder: number;
  onClose: () => void;
}

export function CategoryFormDialog({ kind, category, stations, defaultStationId, nextDisplayOrder, onClose }: CategoryFormDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const fieldSets = useTranslationFields();
  // A question category has a name only; the other kinds also have a description.
  const translationFields: readonly TranslationFieldSpec<CategoryField>[] = kind === 'question' ? fieldSets.name : fieldSets.category;
  const translationKeys = useMemo(() => translationFields.map((field) => field.name), [translationFields]);
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveCategory(kind);

  const schema = useMemo(
    () =>
      z.object({
        nameAr: rules.requiredText(FIELD_LIMITS.name),
        translations: translationsSchema(translationFields, messages),
        slug: rules.slug(),
        description: rules.optionalText(FIELD_LIMITS.summary),
        imageUrl: rules.optionalUrl(),
        stationId: rules.optionalId(),
        displayOrder: rules.nonNegativeInt(),
        isActive: z.boolean(),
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
      nameAr: category?.nameAr ?? '',
      translations: toTranslationFormValues(category?.translations, translationKeys, 'ar'),
      slug: category?.slug ?? '',
      description: category?.description ?? '',
      imageUrl: category?.imageUrl ?? '',
      stationId: category ? (category.stationId ?? '') : defaultStationId,
      displayOrder: category?.displayOrder ?? nextDisplayOrder,
      isActive: category?.isActive ?? true,
    },
  });

  const [nameAr, description] = useWatch({ control, name: ['nameAr', 'description'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: category?.id ?? null,
        input: {
          nameAr: values.nameAr,
          translations: toTranslationPayload(values.translations, translationKeys),
          slug: values.slug,
          description: emptyToNull(values.description),
          imageUrl: emptyToNull(values.imageUrl),
          stationId: emptyToNull(values.stationId),
          displayOrder: values.displayOrder,
          isActive: values.isActive,
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={category ? t('categories.edit') : t('categories.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('common:fields.nameAr')} required maxLength={FIELD_LIMITS.name} error={errors.nameAr?.message} {...register('nameAr')} />
          <TextField
            label={t('common:fields.slug')}
            dir="ltr"
            required
            maxLength={FIELD_LIMITS.slug}
            hint={t('common:fields.slugHint')}
            error={errors.slug?.message}
            {...register('slug')}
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
          {kind === 'content' ? (
            <SelectField
              label={t('common:fields.station')}
              placeholder={t('categories.generalSection')}
              hint={t('categories.stationHint')}
              options={stations.map((station) => ({ value: station.id, label: station.name }))}
              error={errors.stationId?.message}
              containerClassName="sm:col-span-2"
              {...register('stationId')}
            />
          ) : null}
          {kind === 'question' ? null : (
            <TextAreaField
              label={t('common:fields.description')}
              rows={3}
              maxLength={FIELD_LIMITS.summary}
              error={errors.description?.message}
              containerClassName="sm:col-span-2"
              {...register('description')}
            />
          )}
          {kind === 'station' ? (
            <Controller
              control={control}
              name="imageUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('categories.image')}
                  // Shown small and square beside the name of the category on the channels page.
                  kind="General"
                  aspect={1}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.imageUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
          ) : null}
          <CheckboxField label={t('common:fields.active')} description={t('categories.activeHint')} className="sm:col-span-2" {...register('isActive')} />
          <TranslationsField
            control={control}
            name="translations"
            fields={translationFields}
            sourceLanguageCode="ar"
            source={{ name: nameAr, description }}
            className="sm:col-span-2"
          />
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
