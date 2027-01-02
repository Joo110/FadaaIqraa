import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { languageAttributes } from '@/i18n/languages';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useContentCategories } from '@/modules/content/hooks/useContent';
import { AGE_GROUPS } from '@/modules/content/types/content.types';
import type { AgeGroup } from '@/modules/content/types/content.types';
import { CountrySelect } from '@/modules/countries';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { PeoplePickerField } from '@/modules/people/components/PeoplePickerField';
import type { PersonRef } from '@/modules/people/types/people.types';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { CourseField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, LinkButton, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS, toNullableNumber } from '@/shared/utils/validation';

import { useSaveSeries } from '../hooks/useAdminSeries';
import { SERIES_TYPES } from '../types/series.types';
import type { AdminSeries } from '../types/series.types';

const TRANSLATION_KEYS: readonly CourseField[] = ['title', 'summary', 'description'];
const PINNED_TRANSLATIONS: readonly string[] = ['ar', 'en'];
const FIRST_YEAR = 1900;
const LAST_YEAR = 2200;

export interface SeriesFormProps {
  series: AdminSeries | null;
  canManage: boolean;
  onSaved: (series: AdminSeries) => void;
}

/** The details of a series: what it is called, where it belongs, how it looks, and its texts in other languages. */
export function SeriesForm({ series, canManage, onSaved }: SeriesFormProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().course;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveSeries();
  const stations = useStationOptions();
  const languages = useContentLanguages();
  // The profiles are looked up in the dashboard's own list, which takes the right to see it.
  const canPickPeople = usePermissions().has(PERMISSIONS.peopleView);

  const schema = useMemo(
    () =>
      z.object({
        title: rules.requiredText(FIELD_LIMITS.title),
        slug: rules.optionalSlug(),
        summary: rules.optionalText(FIELD_LIMITS.summary),
        description: z.string(),
        type: z.enum(['Series', 'Documentary', 'Program']),
        stationId: rules.requiredId(),
        categoryId: rules.optionalId(),
        languageId: rules.requiredId(),
        posterUrl: rules.optionalUrl(),
        backdropUrl: rules.optionalUrl(),
        trailerUrl: rules.optionalUrl(),
        releaseYear: z
          .number()
          .int()
          .min(FIRST_YEAR, t('series.yearRange', { from: FIRST_YEAR, to: LAST_YEAR }))
          .max(LAST_YEAR, t('series.yearRange', { from: FIRST_YEAR, to: LAST_YEAR }))
          .nullable(),
        ageGroup: z.string(),
        isFeatured: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
        translations: translationsSchema(translationFields, messages),
        countryCode: z.string(),
        people: z.array(z.custom<PersonRef>()),
      }),
    [rules, messages, translationFields, t],
  );

  type FormValues = z.infer<typeof schema>;

  const defaultLanguageId = languages.data?.find((language) => language.isDefault)?.id ?? '';

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    formState: { errors, isDirty },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(series),
  });

  const [stationId, languageId, title, summary, description] = useWatch({ control, name: ['stationId', 'languageId', 'title', 'summary', 'description'] });
  const categories = useContentCategories(stationId || undefined);
  const sourceLanguageCode = languages.data?.find((language) => language.id === languageId)?.code ?? series?.languageCode ?? '';
  const sourceText = languageAttributes(sourceLanguageCode);

  useEffect(() => {
    if (!series && defaultLanguageId && !getValues('languageId')) {
      setValue('languageId', defaultLanguageId);
    }
  }, [series, defaultLanguageId, getValues, setValue]);

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: series?.id ?? null,
        request: {
          title: values.title,
          slug: emptyToNull(values.slug),
          summary: emptyToNull(values.summary),
          description: emptyToNull(values.description),
          type: values.type,
          stationId: values.stationId,
          categoryId: emptyToNull(values.categoryId),
          languageId: values.languageId,
          posterUrl: emptyToNull(values.posterUrl),
          backdropUrl: emptyToNull(values.backdropUrl),
          trailerUrl: emptyToNull(values.trailerUrl),
          releaseYear: values.releaseYear,
          ageGroup: (emptyToNull(values.ageGroup) as AgeGroup | null) ?? null,
          isFeatured: values.isFeatured,
          displayOrder: values.displayOrder,
          translations: toTranslationPayload(values.translations, TRANSLATION_KEYS),
          countryCode: emptyToNull(values.countryCode),
          // Without the list in hand nothing is sent, and the API keeps the people the series already names.
          personIds: canPickPeople ? values.people.map((person) => person.id) : undefined,
        },
      },
      {
        onSuccess: (saved) => {
          reset(saved.translations ? toFormValues(saved) : { ...toFormValues(saved), translations: values.translations });
          onSaved(saved);
        },
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-6">
      <fieldset disabled={!canManage} className="flex min-w-0 flex-col gap-6">
        <AdminCard title={t('series.sections.basics')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('common:fields.title')}
              required
              maxLength={FIELD_LIMITS.title}
              error={errors.title?.message}
              containerClassName="sm:col-span-2"
              {...sourceText}
              {...register('title')}
            />
            <SelectField
              label={t('series.kind')}
              required
              options={SERIES_TYPES.map((value) => ({ value, label: t(`series.types.${value}`) }))}
              error={errors.type?.message}
              {...register('type')}
            />
            <SelectField
              label={t('common:fields.language')}
              required
              placeholder={t('common:fields.choose')}
              options={(languages.data ?? []).map((language) => ({ value: language.id, label: language.nativeName }))}
              error={errors.languageId?.message}
              {...register('languageId')}
            />
            <SelectField
              label={t('common:fields.station')}
              required
              placeholder={t('common:fields.choose')}
              options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
              error={errors.stationId?.message}
              {...register('stationId', { onChange: () => setValue('categoryId', '') })}
            />
            <SelectField
              label={t('common:fields.section')}
              placeholder={t('common:fields.none')}
              options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
              disabled={!stationId}
              error={errors.categoryId?.message}
              {...register('categoryId')}
            />
            <TextField label={t('common:fields.slug')} dir="auto" maxLength={FIELD_LIMITS.slug} hint={t('content.slugHint')} error={errors.slug?.message} {...register('slug')} />
            <TextField
              label={t('series.releaseYear')}
              type="number"
              inputMode="numeric"
              min={FIRST_YEAR}
              max={LAST_YEAR}
              error={errors.releaseYear?.message}
              {...register('releaseYear', { setValueAs: toNullableNumber })}
            />
            <TextAreaField
              label={t('common:fields.summary')}
              rows={3}
              maxLength={FIELD_LIMITS.summary}
              error={errors.summary?.message}
              containerClassName="sm:col-span-2"
              {...sourceText}
              {...register('summary')}
            />
            <TextAreaField
              label={t('common:fields.description')}
              rows={6}
              error={errors.description?.message}
              containerClassName="sm:col-span-2"
              {...sourceText}
              {...register('description')}
            />
          </div>
        </AdminCard>

        <AdminCard title={t('series.sections.pictures')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Controller
              control={control}
              name="posterUrl"
              render={({ field }) => (
                <div className="flex flex-col gap-2">
                  <ImageUploadField
                    label={t('series.poster')}
                    kind="General"
                    aspect={2 / 3}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.posterUrl?.message}
                  />
                  <p className="text-sm text-ink-muted">{t('series.posterHint')}</p>
                </div>
              )}
            />
            <Controller
              control={control}
              name="backdropUrl"
              render={({ field }) => (
                <div className="flex flex-col gap-2">
                  <ImageUploadField
                    label={t('series.backdrop')}
                    kind="Cover"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.backdropUrl?.message}
                  />
                  <p className="text-sm text-ink-muted">{t('series.backdropHint')}</p>
                </div>
              )}
            />
            <TextField
              label={t('series.trailer')}
              type="url"
              dir="ltr"
              hint={t('series.trailerHint')}
              error={errors.trailerUrl?.message}
              containerClassName="sm:col-span-2"
              {...register('trailerUrl')}
            />
          </div>
        </AdminCard>

        <AdminCard title={t('content.sections.people')}>
          <div className="grid gap-4 sm:grid-cols-2">
            {canPickPeople ? (
              <Controller
                control={control}
                name="people"
                render={({ field }) => (
                  <PeoplePickerField
                    legend={t('people.picker.legend')}
                    hint={t('people.picker.hint')}
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.people?.message}
                    className="sm:col-span-2"
                  />
                )}
              />
            ) : null}
            <CountrySelect
              label={t('common:fields.country')}
              emptyLabel={t('common:fields.noCountry')}
              hint={t('content.countryHint')}
              error={errors.countryCode?.message}
              {...register('countryCode')}
            />
          </div>
        </AdminCard>

        <AdminCard title={t('series.sections.presentation')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label={t('content.ageGroup')}
              placeholder={t('common:fields.none')}
              options={AGE_GROUPS.map((value) => ({ value, label: t(`common:enums.ageGroup.${value}`) }))}
              error={errors.ageGroup?.message}
              {...register('ageGroup')}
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
            <CheckboxField label={t('common:fields.featured')} description={t('series.featuredHint')} className="sm:col-span-2" {...register('isFeatured')} />
          </div>
        </AdminCard>

        <AdminCard>
          <TranslationsField
            control={control}
            name="translations"
            fields={translationFields}
            sourceLanguageCode={sourceLanguageCode}
            source={{ title, summary, description }}
            pinned={PINNED_TRANSLATIONS}
          />
        </AdminCard>
      </fieldset>

      {canManage ? (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-line bg-surface/95 p-4 shadow-raised backdrop-blur">
          {series ? null : <FormNotice tone="info" className="me-auto border-0 bg-transparent p-0">{t('series.draftNotice')}</FormNotice>}
          <LinkButton to="/admin/series" variant="outline">
            {t('common:actions.cancel')}
          </LinkButton>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={Boolean(series) && !isDirty}>
            {t('common:actions.save')}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function toFormValues(series: AdminSeries | null) {
  return {
    title: series?.title ?? '',
    slug: series?.slug ?? '',
    summary: series?.summary ?? '',
    description: series?.description ?? '',
    type: series?.type ?? ('Series' as const),
    stationId: series?.stationId ?? '',
    categoryId: series?.categoryId ?? '',
    languageId: series?.languageId ?? '',
    posterUrl: series?.posterUrl ?? '',
    backdropUrl: series?.backdropUrl ?? '',
    trailerUrl: series?.trailerUrl ?? '',
    releaseYear: series?.releaseYear ?? null,
    ageGroup: series?.ageGroup ?? '',
    isFeatured: series?.isFeatured ?? false,
    displayOrder: series?.displayOrder ?? 0,
    translations: toTranslationFormValues(series?.translations, TRANSLATION_KEYS, series?.languageCode),
    countryCode: series?.countryCode ?? '',
    people: series?.people ?? [],
  };
}
