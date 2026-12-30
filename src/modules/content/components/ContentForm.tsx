import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { languageAttributes } from '@/i18n/languages';
import { useAcademies } from '@/modules/academies/hooks/useAcademies';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { ContentField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, LinkButton, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS, toNullableNumber } from '@/shared/utils/validation';

import { MEDIA_REQUIRED_TYPES } from '../constants/workflow';
import { useSaveContent } from '../hooks/useAdminContent';
import { useContentCategories } from '../hooks/useContent';
import { AGE_GROUPS, CONTENT_TYPES, RIGHTS_TYPES } from '../types/content.types';
import type { AdminContent, AgeGroup, ContentType } from '../types/content.types';

const TRANSLATION_KEYS: readonly ContentField[] = ['title', 'summary', 'body', 'metaTitle', 'metaDescription', 'metaKeywords'];

/** Arabic and English are offered first, whichever of them is not the original language of the item. */
const PINNED_TRANSLATIONS: readonly string[] = ['ar', 'en'];

export interface ContentFormProps {
  content: AdminContent | null;
  /** The type a new item starts with. */
  initialType?: ContentType;
  canManage: boolean;
  onSaved: (content: AdminContent) => void;
}

export function ContentForm({ content, initialType, canManage, onSaved }: ContentFormProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().content;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveContent();
  const stations = useStationOptions();
  const languages = useContentLanguages();
  const academies = useAcademies();

  const schema = useMemo(
    () =>
      z
        .object({
          title: rules.requiredText(FIELD_LIMITS.title),
          slug: rules.optionalSlug(),
          summary: rules.optionalText(FIELD_LIMITS.summary),
          body: z.string(),
          type: z.enum(['Video', 'Audio', 'LiveBroadcast', 'Article', 'Book', 'Documentary', 'Lesson', 'Event']),
          stationId: rules.requiredId(),
          categoryId: rules.optionalId(),
          academyId: rules.optionalId(),
          languageId: rules.requiredId(),
          thumbnailUrl: rules.optionalUrl(),
          mediaUrl: rules.optionalUrl(),
          durationSeconds: rules.optionalNonNegativeInt(),
          authorName: rules.optionalText(FIELD_LIMITS.personName),
          startsAt: z.string(),
          endsAt: z.string(),
          location: rules.optionalText(FIELD_LIMITS.reference),
          rightsType: z.enum(['OriginalProduction', 'Licensed']),
          licenseReference: rules.optionalText(FIELD_LIMITS.reference),
          ageGroup: z.string(),
          isFeatured: z.boolean(),
          displayOrder: rules.nonNegativeInt(),
          publishedAt: z.string(),
          metaTitle: rules.optionalText(FIELD_LIMITS.title),
          metaDescription: rules.optionalText(FIELD_LIMITS.summary),
          metaKeywords: rules.optionalText(FIELD_LIMITS.keywords),
          translations: translationsSchema(translationFields, messages),
        })
        .refine((values) => !values.startsAt || !values.endsAt || new Date(values.endsAt) >= new Date(values.startsAt), {
          path: ['endsAt'],
          message: t('common:validation.endBeforeStart'),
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
    defaultValues: toFormValues(content, initialType),
  });

  const [type, stationId, rightsType, languageId] = useWatch({ control, name: ['type', 'stationId', 'rightsType', 'languageId'] });
  const [title, summary, body, metaTitle, metaDescription, metaKeywords] = useWatch({
    control,
    name: ['title', 'summary', 'body', 'metaTitle', 'metaDescription', 'metaKeywords'],
  });
  const categories = useContentCategories(stationId || undefined);

  // The main fields hold the text in the language chosen for the item; every other language is a translation.
  const sourceLanguageCode = languages.data?.find((language) => language.id === languageId)?.code ?? content?.languageCode ?? '';
  const sourceText = languageAttributes(sourceLanguageCode);

  useEffect(() => {
    if (!content && defaultLanguageId && !getValues('languageId')) {
      setValue('languageId', defaultLanguageId);
    }
  }, [content, defaultLanguageId, getValues, setValue]);

  const serverFeatured = content?.isFeatured;
  const serverPublishedAt = content?.publishedAt;

  useEffect(() => {
    if (serverFeatured !== undefined) {
      setValue('isFeatured', serverFeatured);
      setValue('publishedAt', toDateInputValue(serverPublishedAt));
    }
  }, [serverFeatured, serverPublishedAt, setValue]);

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: content?.id ?? null,
        request: {
          title: values.title,
          slug: emptyToNull(values.slug),
          summary: emptyToNull(values.summary),
          body: emptyToNull(values.body),
          type: values.type,
          stationId: values.stationId,
          categoryId: emptyToNull(values.categoryId),
          academyId: emptyToNull(values.academyId),
          languageId: values.languageId,
          thumbnailUrl: emptyToNull(values.thumbnailUrl),
          mediaUrl: emptyToNull(values.mediaUrl),
          durationSeconds: values.durationSeconds,
          authorName: emptyToNull(values.authorName),
          startsAt: fromDateInputValue(values.startsAt),
          endsAt: fromDateInputValue(values.endsAt),
          location: emptyToNull(values.location),
          rightsType: values.rightsType,
          licenseReference: emptyToNull(values.licenseReference),
          ageGroup: (emptyToNull(values.ageGroup) as AgeGroup | null) ?? null,
          isFeatured: values.isFeatured,
          displayOrder: values.displayOrder,
          publishedAt: fromDateInputValue(values.publishedAt),
          metaTitle: emptyToNull(values.metaTitle),
          metaDescription: emptyToNull(values.metaDescription),
          metaKeywords: emptyToNull(values.metaKeywords),
          translations: toTranslationPayload(values.translations, TRANSLATION_KEYS),
        },
      },
      {
        onSuccess: (saved) => {
          // An answer without the translations leaves the ones of the form in place instead of emptying the editor.
          reset(saved.translations ? toFormValues(saved) : { ...toFormValues(saved), translations: values.translations });
          onSaved(saved);
        },
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  const sectionOptions = (categories.data ?? []).map((category) => ({ value: category.id, label: category.name }));
  const mediaRequired = MEDIA_REQUIRED_TYPES.includes(type);

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-6">
      <fieldset disabled={!canManage} className="flex min-w-0 flex-col gap-6">
        <AdminCard title={t('content.sections.basics')}>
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
              label={t('common:fields.type')}
              required
              options={CONTENT_TYPES.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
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
              options={sectionOptions}
              disabled={!stationId}
              error={errors.categoryId?.message}
              {...register('categoryId')}
            />
            <TextField
              label={t('common:fields.slug')}
              dir="auto"
              maxLength={FIELD_LIMITS.slug}
              hint={t('content.slugHint')}
              error={errors.slug?.message}
              {...register('slug')}
            />
            <SelectField
              label={t('common:fields.academy')}
              placeholder={t('common:fields.none')}
              options={(academies.data ?? []).map((academy) => ({ value: academy.id, label: academy.name }))}
              error={errors.academyId?.message}
              {...register('academyId')}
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
              label={t('common:fields.body')}
              rows={10}
              hint={type === 'Article' ? t('content.bodyRequiredHint') : undefined}
              error={errors.body?.message}
              containerClassName="sm:col-span-2"
              {...sourceText}
              {...register('body')}
            />
          </div>
        </AdminCard>

        <AdminCard title={t('content.sections.media')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('common:fields.mediaUrl')}
              type="url"
              dir="ltr"
              hint={mediaRequired ? t('content.mediaRequiredHint') : t('content.mediaHint')}
              error={errors.mediaUrl?.message}
              containerClassName="sm:col-span-2"
              {...register('mediaUrl')}
            />
            <Controller
              control={control}
              name="thumbnailUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('common:fields.thumbnail')}
                  kind="Thumbnail"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.thumbnailUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <TextField label={t('common:fields.author')} maxLength={FIELD_LIMITS.personName} error={errors.authorName?.message} {...register('authorName')} />
            <TextField
              label={t('content.durationSeconds')}
              type="number"
              inputMode="numeric"
              min={0}
              error={errors.durationSeconds?.message}
              {...register('durationSeconds', { setValueAs: toNullableNumber })}
            />
          </div>
        </AdminCard>

        <AdminCard title={t('content.sections.schedule')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('common:fields.startsAt')}
              type="datetime-local"
              hint={type === 'Event' ? t('content.eventDateHint') : undefined}
              error={errors.startsAt?.message}
              {...register('startsAt')}
            />
            <TextField label={t('common:fields.endsAt')} type="datetime-local" error={errors.endsAt?.message} {...register('endsAt')} />
            <TextField label={t('common:fields.location')} maxLength={FIELD_LIMITS.reference} error={errors.location?.message} {...register('location')} />
            <TextField
              label={t('common:fields.publishedAt')}
              type="datetime-local"
              hint={t('content.publishedAtHint')}
              error={errors.publishedAt?.message}
              {...register('publishedAt')}
            />
          </div>
        </AdminCard>

        <AdminCard title={t('content.sections.rights')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label={t('content.rightsType')}
              options={RIGHTS_TYPES.map((value) => ({ value, label: t(`common:enums.rightsType.${value}`) }))}
              error={errors.rightsType?.message}
              {...register('rightsType')}
            />
            <TextField
              label={t('content.licenseReference')}
              maxLength={FIELD_LIMITS.reference}
              hint={rightsType === 'Licensed' ? t('content.licenseRequiredHint') : undefined}
              error={errors.licenseReference?.message}
              {...register('licenseReference')}
            />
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
            <CheckboxField label={t('common:fields.featured')} description={t('content.featuredHint')} className="sm:col-span-2" {...register('isFeatured')} />
          </div>
        </AdminCard>

        <AdminCard title={t('content.sections.seo')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('content.metaTitle')} maxLength={FIELD_LIMITS.title} error={errors.metaTitle?.message} {...sourceText} {...register('metaTitle')} />
            <TextField
              label={t('content.metaKeywords')}
              maxLength={FIELD_LIMITS.keywords}
              error={errors.metaKeywords?.message}
              {...sourceText}
              {...register('metaKeywords')}
            />
            <TextAreaField
              label={t('content.metaDescription')}
              rows={2}
              maxLength={FIELD_LIMITS.summary}
              error={errors.metaDescription?.message}
              containerClassName="sm:col-span-2"
              {...sourceText}
              {...register('metaDescription')}
            />
          </div>
        </AdminCard>

        <AdminCard>
          <TranslationsField
            control={control}
            name="translations"
            fields={translationFields}
            sourceLanguageCode={sourceLanguageCode}
            source={{ title, summary, body, metaTitle, metaDescription, metaKeywords }}
            pinned={PINNED_TRANSLATIONS}
          />
        </AdminCard>
      </fieldset>

      {canManage ? (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-line bg-surface/95 p-4 shadow-raised backdrop-blur">
          {content ? null : <FormNotice tone="info" className="me-auto border-0 bg-transparent p-0">{t('content.draftNotice')}</FormNotice>}
          <LinkButton to="/admin/content" variant="outline">
            {t('common:actions.cancel')}
          </LinkButton>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={Boolean(content) && !isDirty}>
            {t('common:actions.save')}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function toFormValues(content: AdminContent | null, initialType: ContentType = 'Video') {
  return {
    title: content?.title ?? '',
    slug: content?.slug ?? '',
    summary: content?.summary ?? '',
    body: content?.body ?? '',
    type: content?.type ?? initialType,
    stationId: content?.stationId ?? '',
    categoryId: content?.categoryId ?? '',
    academyId: content?.academyId ?? '',
    languageId: content?.languageId ?? '',
    thumbnailUrl: content?.thumbnailUrl ?? '',
    mediaUrl: content?.mediaUrl ?? '',
    durationSeconds: content?.durationSeconds ?? null,
    authorName: content?.authorName ?? '',
    startsAt: toDateInputValue(content?.startsAt),
    endsAt: toDateInputValue(content?.endsAt),
    location: content?.location ?? '',
    rightsType: content?.rightsType ?? ('OriginalProduction' as const),
    licenseReference: content?.licenseReference ?? '',
    ageGroup: content?.ageGroup ?? '',
    isFeatured: content?.isFeatured ?? false,
    displayOrder: content?.displayOrder ?? 0,
    publishedAt: toDateInputValue(content?.publishedAt),
    metaTitle: content?.metaTitle ?? '',
    metaDescription: content?.metaDescription ?? '',
    metaKeywords: content?.metaKeywords ?? '',
    translations: toTranslationFormValues(content?.translations, TRANSLATION_KEYS, content?.languageCode),
  };
}
