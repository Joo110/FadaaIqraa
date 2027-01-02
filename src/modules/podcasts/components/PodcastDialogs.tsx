import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CountrySelect } from '@/modules/countries';
import { ImageUploadField, MediaFileField, parseDuration } from '@/modules/mediaLibrary';
import { PeoplePickerField } from '@/modules/people/components/PeoplePickerField';
import type { PersonRef } from '@/modules/people/types/people.types';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, formatDuration, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS, toNullableNumber } from '@/shared/utils/validation';

import { useAdminPodcastCategories, useEpisodePublished, useSaveEpisode, useSavePodcast, useSavePodcastCategory } from '../hooks/useAdminPodcasts';
import { EPISODE_MEDIA_TYPES } from '../types/podcast.types';
import type { AdminEpisode, AdminPodcast, EpisodeMediaType, PodcastCategory } from '../types/podcast.types';

const TEXT_KEYS = ['name', 'description'] as const;
const NAME_KEYS = ['name'] as const;

export function PodcastCategoryDialog({ category, nextDisplayOrder, onClose }: { category: PodcastCategory | null; nextDisplayOrder: number; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().name;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSavePodcastCategory();

  const schema = useMemo(
    () =>
      z.object({
        nameAr: rules.requiredText(FIELD_LIMITS.name),
        translations: translationsSchema(translationFields, messages),
        slug: rules.optionalSlug().refine((value) => value === '' || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), messages.slug),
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
      translations: toTranslationFormValues(category?.translations, NAME_KEYS, 'ar'),
      slug: category?.slug ?? '',
      displayOrder: category?.displayOrder ?? nextDisplayOrder,
      isActive: category?.isActive ?? true,
    },
  });

  const nameAr = useWatch({ control, name: 'nameAr' });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: category?.id ?? null,
        request: {
          nameAr: values.nameAr,
          slug: emptyToNull(values.slug),
          displayOrder: values.displayOrder,
          isActive: values.isActive,
          translations: toTranslationPayload(values.translations, NAME_KEYS),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={category ? t('categories.edit') : t('categories.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('common:fields.nameAr')} required maxLength={FIELD_LIMITS.name} error={errors.nameAr?.message} containerClassName="sm:col-span-2" {...register('nameAr')} />
          <TextField label={t('common:fields.slug')} dir="ltr" maxLength={FIELD_LIMITS.slug} hint={t('content.slugHint')} error={errors.slug?.message} {...register('slug')} />
          <TextField
            label={t('common:fields.displayOrder')}
            type="number"
            inputMode="numeric"
            min={0}
            required
            error={errors.displayOrder?.message}
            {...register('displayOrder', { valueAsNumber: true })}
          />
          <CheckboxField label={t('common:fields.active')} description={t('categories.activeHint')} className="sm:col-span-2" {...register('isActive')} />
          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: nameAr }} className="sm:col-span-2" />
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

export function PodcastDialog({ podcast, onClose, onSaved }: { podcast: AdminPodcast | null; onClose: () => void; onSaved?: (podcast: AdminPodcast) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().banner;
  const applyFieldErrors = useServerFieldErrors();
  const categories = useAdminPodcastCategories();
  const save = useSavePodcast();
  // The profiles are looked up in the dashboard's own list, which takes the right to see it.
  const canPickPeople = usePermissions().has(PERMISSIONS.peopleView);

  const schema = useMemo(
    () =>
      z.object({
        titleAr: rules.requiredText(FIELD_LIMITS.name),
        descriptionAr: rules.optionalText(FIELD_LIMITS.summary),
        translations: translationsSchema(translationFields, messages),
        coverImageUrl: rules.optionalUrl(),
        categoryId: rules.optionalId(),
        hosts: rules.optionalText(FIELD_LIMITS.keywords),
        slug: rules.optionalSlug(),
        countryCode: z.string(),
        people: z.array(z.custom<PersonRef>()),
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
      titleAr: podcast?.titleAr ?? '',
      descriptionAr: podcast?.descriptionAr ?? '',
      translations: toTranslationFormValues(podcast?.translations, TEXT_KEYS, 'ar'),
      coverImageUrl: podcast?.coverImageUrl ?? '',
      categoryId: podcast?.categoryId ?? '',
      hosts: podcast?.hosts ?? '',
      slug: podcast?.slug ?? '',
      countryCode: podcast?.countryCode ?? '',
      people: podcast?.people ?? [],
    },
  });

  const [titleAr, descriptionAr] = useWatch({ control, name: ['titleAr', 'descriptionAr'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: podcast?.id ?? null,
        request: {
          titleAr: values.titleAr,
          slug: emptyToNull(values.slug),
          descriptionAr: emptyToNull(values.descriptionAr),
          coverImageUrl: emptyToNull(values.coverImageUrl),
          categoryId: emptyToNull(values.categoryId),
          hosts: emptyToNull(values.hosts),
          displayOrder: podcast?.displayOrder ?? null,
          translations: toTranslationPayload(values.translations, TEXT_KEYS),
          countryCode: emptyToNull(values.countryCode),
          // Without the list in hand nothing is sent, and the API keeps the people the podcast already names.
          personIds: canPickPeople ? values.people.map((person) => person.id) : undefined,
        },
      },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved?.(saved);
        },
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <Dialog open onClose={onClose} title={podcast ? t('podcasts.edit') : t('podcasts.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('podcasts.details')}>
            <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.name} error={errors.titleAr?.message} containerClassName="sm:col-span-2" {...register('titleAr')} />
            <TextAreaField
              label={t('common:fields.description')}
              rows={3}
              maxLength={FIELD_LIMITS.summary}
              error={errors.descriptionAr?.message}
              containerClassName="sm:col-span-2"
              {...register('descriptionAr')}
            />
            <SelectField
              label={t('common:fields.category')}
              placeholder={t('common:fields.none')}
              options={(categories.data ?? []).filter((category) => category.isActive || category.id === podcast?.categoryId).map((category) => ({ value: category.id, label: category.name }))}
              error={errors.categoryId?.message}
              {...register('categoryId')}
            />
            <TextField label={t('podcasts.hosts')} maxLength={FIELD_LIMITS.keywords} hint={t('podcasts.namesHint')} error={errors.hosts?.message} {...register('hosts')} />
            {canPickPeople ? (
              <Controller
                control={control}
                name="people"
                render={({ field }) => (
                  <PeoplePickerField
                    legend={t('people.picker.legend')}
                    hint={t('podcasts.peopleHint')}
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
            <TextField
              label={t('common:fields.slug')}
              dir="ltr"
              maxLength={FIELD_LIMITS.slug}
              hint={t('content.slugHint')}
              error={errors.slug?.message}
              {...register('slug')}
            />
            <Controller
              control={control}
              name="coverImageUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('common:fields.coverImage')}
                  kind="Cover"
                  // The cover of a podcast is a square, as podcast applications show it.
                  aspect={1}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.coverImageUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: titleAr, description: descriptionAr }} />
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

function isEpisodeMedia(value: string): value is EpisodeMediaType {
  return (EPISODE_MEDIA_TYPES as readonly string[]).includes(value);
}

export function EpisodeDialog({ podcastId, episode, onClose }: { podcastId: string; episode: AdminEpisode | null; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().banner;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveEpisode();

  const schema = useMemo(
    () =>
      z.object({
        titleAr: rules.requiredText(FIELD_LIMITS.name),
        descriptionAr: rules.optionalText(FIELD_LIMITS.summary),
        translations: translationsSchema(translationFields, messages),
        mediaType: z.enum(['Audio', 'Video']),
        mediaUrl: rules.optionalUrl(),
        duration: z
          .string()
          .trim()
          .refine((value) => value === '' || parseDuration(value) !== null, t('podcasts.episodes.durationInvalid')),
        coverImageUrl: rules.optionalUrl(),
        hosts: rules.optionalText(FIELD_LIMITS.keywords),
        guests: rules.optionalText(FIELD_LIMITS.keywords),
        seasonNumber: rules.optionalNonNegativeInt(),
        episodeNumber: rules.optionalNonNegativeInt(),
        slug: rules.optionalSlug(),
      }),
    [rules, messages, translationFields, t],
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
      titleAr: episode?.titleAr ?? '',
      descriptionAr: episode?.descriptionAr ?? '',
      translations: toTranslationFormValues(episode?.translations, TEXT_KEYS, 'ar'),
      mediaType: episode?.mediaType ?? 'Audio',
      mediaUrl: episode?.mediaUrl ?? '',
      duration: formatDuration(episode?.durationSeconds) ?? '',
      coverImageUrl: episode?.coverImageUrl ?? '',
      hosts: episode?.hosts ?? '',
      guests: episode?.guests ?? '',
      seasonNumber: episode?.seasonNumber ?? null,
      episodeNumber: episode?.episodeNumber ?? null,
      slug: episode?.slug ?? '',
    },
  });

  const [titleAr, descriptionAr, mediaType] = useWatch({ control, name: ['titleAr', 'descriptionAr', 'mediaType'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: episode?.id ?? null,
        request: {
          podcastId: episode?.podcastId ?? podcastId,
          titleAr: values.titleAr,
          slug: emptyToNull(values.slug),
          descriptionAr: emptyToNull(values.descriptionAr),
          mediaType: values.mediaType,
          mediaUrl: emptyToNull(values.mediaUrl),
          durationSeconds: values.duration ? parseDuration(values.duration) : null,
          coverImageUrl: emptyToNull(values.coverImageUrl),
          hosts: emptyToNull(values.hosts),
          guests: emptyToNull(values.guests),
          seasonNumber: values.seasonNumber || null,
          episodeNumber: values.episodeNumber || null,
          translations: toTranslationPayload(values.translations, TEXT_KEYS),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={episode ? t('podcasts.episodes.edit') : t('podcasts.episodes.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('podcasts.episodes.details')}>
            <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.name} error={errors.titleAr?.message} containerClassName="sm:col-span-2" {...register('titleAr')} />
            <TextAreaField
              label={t('common:fields.description')}
              rows={3}
              maxLength={FIELD_LIMITS.summary}
              error={errors.descriptionAr?.message}
              containerClassName="sm:col-span-2"
              {...register('descriptionAr')}
            />
            <TextField label={t('podcasts.hosts')} maxLength={FIELD_LIMITS.keywords} hint={t('podcasts.namesHint')} error={errors.hosts?.message} {...register('hosts')} />
            <TextField label={t('podcasts.guests')} maxLength={FIELD_LIMITS.keywords} hint={t('podcasts.namesHint')} error={errors.guests?.message} {...register('guests')} />
            <TextField
              label={t('podcasts.episodes.season')}
              type="number"
              inputMode="numeric"
              min={1}
              error={errors.seasonNumber?.message}
              {...register('seasonNumber', { setValueAs: toNullableNumber })}
            />
            <TextField
              label={t('podcasts.episodes.number')}
              type="number"
              inputMode="numeric"
              min={1}
              error={errors.episodeNumber?.message}
              {...register('episodeNumber', { setValueAs: toNullableNumber })}
            />
          </FormSection>

          <FormSection title={t('podcasts.episodes.recording')}>
            <Controller
              control={control}
              name="mediaType"
              render={({ field }) => (
                <SelectField
                  label={t('common:fields.type')}
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(event) => {
                    if (isEpisodeMedia(event.target.value)) {
                      field.onChange(event.target.value);
                    }
                  }}
                  options={EPISODE_MEDIA_TYPES.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
                />
              )}
            />
            <TextField label={t('media.duration')} dir="ltr" inputMode="numeric" placeholder="12:30" hint={t('podcasts.episodes.durationHint')} error={errors.duration?.message} {...register('duration')} />
            <Controller
              control={control}
              name="mediaUrl"
              render={({ field }) => (
                <MediaFileField
                  // A field for sound and a field for video keep their own upload in progress apart.
                  key={mediaType}
                  label={t('podcasts.episodes.recording')}
                  type={mediaType}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  onAsset={(asset) => {
                    if (asset.durationSeconds) {
                      setValue('duration', formatDuration(asset.durationSeconds) ?? '', { shouldDirty: true, shouldValidate: true });
                    }
                  }}
                  error={errors.mediaUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <Controller
              control={control}
              name="coverImageUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('common:fields.thumbnail')}
                  kind="Thumbnail"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.coverImageUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <TextField
              label={t('common:fields.slug')}
              dir="ltr"
              maxLength={FIELD_LIMITS.slug}
              hint={t('content.slugHint')}
              error={errors.slug?.message}
              containerClassName="sm:col-span-2"
              {...register('slug')}
            />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: titleAr, description: descriptionAr }} />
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

/** Choose the moment an episode appears on the site. The time is that of the person's own device. */
export function ScheduleEpisodeDialog({ episode, onClose }: { episode: AdminEpisode; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const publish = useEpisodePublished();
  const schema = useMemo(
    () =>
      z.object({
        publishAt: z
          .string()
          .min(1, t('common:validation.required'))
          .refine((value) => !value || new Date(value).getTime() > Date.now(), t('podcasts.episodes.scheduleFuture')),
      }),
    [t],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { publishAt: episode.publishAt && new Date(episode.publishAt).getTime() > Date.now() ? toDateInputValue(episode.publishAt) : '' },
  });

  const onSubmit = handleSubmit((values) => {
    publish.mutate({ id: episode.id, publish: true, publishAt: fromDateInputValue(values.publishAt) }, { onSuccess: onClose });
  });

  return (
    <Dialog open onClose={onClose} title={t('podcasts.episodes.scheduleTitle')} description={episode.title} size="sm">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-4">
          <TextField label={t('podcasts.episodes.publishAt')} type="datetime-local" required hint={t('podcasts.episodes.scheduleHint')} error={errors.publishAt?.message} {...register('publishAt')} />
          {episode.podcastStatus === 'Draft' ? <FormNotice>{t('podcasts.draftNotice')}</FormNotice> : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={publish.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={publish.isPending}>
            {t('podcasts.episodes.schedule')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
