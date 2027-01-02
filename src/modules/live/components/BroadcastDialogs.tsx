import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { CountrySelect } from '@/modules/countries';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { useAdminPodcastCategories, usePodcastOptions } from '@/modules/podcasts/hooks/useAdminPodcasts';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useConvertRecording, useSaveBroadcast, useSwitchSource } from '../hooks/useAdminLive';
import { BROADCAST_SOURCES, isBroadcastSource } from '../types/live.types';
import type { AdminLiveBroadcast, BroadcastSource, ExternalProvider } from '../types/live.types';
import { detectProvider, PROVIDER_NAMES } from '../utils/externalStream';

const TEXT_KEYS = ['name', 'description'] as const;
const PREVIEW_DELAY_MS = 700;

function endsAfterStart(startsAt: string, endsAt: string): boolean {
  return !startsAt || !endsAt || new Date(endsAt).getTime() > new Date(startsAt).getTime();
}

export function ProviderName({ provider }: { provider: ExternalProvider }) {
  const { t } = useTranslation('admin');

  return <>{provider === 'File' ? t('live.mediaFile') : PROVIDER_NAMES[provider]}</>;
}

/** The address of an external stream with what it was recognised as and, once it is one the platform can show, a preview of it. */
function ExternalStreamPreview({ address, title }: { address: string; title: string }) {
  const { t } = useTranslation('admin');
  const settled = useDebouncedValue(address.trim(), PREVIEW_DELAY_MS);
  const provider = detectProvider(settled);

  if (!provider) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
        {t('live.preview')}
        <Badge tone="neutral">
          <ProviderName provider={provider} />
        </Badge>
      </span>
      <div className="max-w-xl">
        <VideoPlayer url={settled} title={title} />
      </div>
    </div>
  );
}

export function BroadcastDialog({ broadcast, onClose, onSaved }: { broadcast: AdminLiveBroadcast | null; onClose: () => void; onSaved?: (broadcast: AdminLiveBroadcast) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().banner;
  const applyFieldErrors = useServerFieldErrors();
  const categories = useAdminPodcastCategories();
  const save = useSaveBroadcast();
  const onAir = broadcast?.status === 'Live';

  const schema = useMemo(
    () =>
      z
        .object({
          titleAr: rules.requiredText(FIELD_LIMITS.name),
          descriptionAr: rules.optionalText(FIELD_LIMITS.summary),
          translations: translationsSchema(translationFields, messages),
          thumbnailUrl: rules.optionalUrl(),
          categoryId: rules.optionalId(),
          source: z.enum(['Camera', 'External']),
          externalUrl: rules.optionalText(FIELD_LIMITS.url),
          scheduledStartAt: z.string(),
          scheduledEndAt: z.string(),
          recordingEnabled: z.boolean(),
          chatEnabled: z.boolean(),
          slug: rules.optionalSlug(),
          countryCode: z.string(),
        })
        .refine((values) => values.source !== 'External' || detectProvider(values.externalUrl) !== null, { path: ['externalUrl'], message: t('common:validation.streamUrl') })
        .refine((values) => endsAfterStart(values.scheduledStartAt, values.scheduledEndAt), { path: ['scheduledEndAt'], message: t('common:validation.endBeforeStart') }),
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
      titleAr: broadcast?.titleAr ?? '',
      descriptionAr: broadcast?.descriptionAr ?? '',
      translations: toTranslationFormValues(broadcast?.translations, TEXT_KEYS, 'ar'),
      thumbnailUrl: broadcast?.thumbnailUrl ?? '',
      categoryId: broadcast?.categoryId ?? '',
      source: broadcast?.source ?? 'Camera',
      externalUrl: broadcast?.externalUrl ?? '',
      scheduledStartAt: toDateInputValue(broadcast?.scheduledStartAt),
      scheduledEndAt: toDateInputValue(broadcast?.scheduledEndAt),
      recordingEnabled: broadcast?.recordingEnabled ?? true,
      chatEnabled: broadcast?.chatEnabled ?? true,
      slug: broadcast?.slug ?? '',
      countryCode: broadcast?.countryCode ?? '',
    },
  });

  const [titleAr, descriptionAr, source, externalUrl] = useWatch({ control, name: ['titleAr', 'descriptionAr', 'source', 'externalUrl'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: broadcast?.id ?? null,
        request: {
          titleAr: values.titleAr,
          slug: emptyToNull(values.slug),
          descriptionAr: emptyToNull(values.descriptionAr),
          thumbnailUrl: emptyToNull(values.thumbnailUrl),
          categoryId: emptyToNull(values.categoryId),
          source: values.source,
          externalUrl: values.source === 'External' ? emptyToNull(values.externalUrl) : null,
          scheduledStartAt: fromDateInputValue(values.scheduledStartAt),
          scheduledEndAt: fromDateInputValue(values.scheduledEndAt),
          recordingEnabled: values.recordingEnabled,
          chatEnabled: values.chatEnabled,
          translations: toTranslationPayload(values.translations, TEXT_KEYS),
          countryCode: emptyToNull(values.countryCode),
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
    <Dialog open onClose={onClose} title={broadcast ? t('live.edit') : t('live.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('live.details')}>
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
              options={(categories.data ?? []).filter((category) => category.isActive || category.id === broadcast?.categoryId).map((category) => ({ value: category.id, label: category.name }))}
              error={errors.categoryId?.message}
              {...register('categoryId')}
            />
            <TextField label={t('common:fields.slug')} dir="ltr" maxLength={FIELD_LIMITS.slug} hint={t('content.slugHint')} error={errors.slug?.message} {...register('slug')} />
            <CountrySelect
              label={t('common:fields.country')}
              emptyLabel={t('common:fields.noCountry')}
              hint={t('content.countryHint')}
              error={errors.countryCode?.message}
              {...register('countryCode')}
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
          </FormSection>

          <FormSection title={t('live.source')}>
            <SelectField
              label={t('live.source')}
              disabled={onAir}
              hint={onAir ? t('live.switchHint') : undefined}
              options={BROADCAST_SOURCES.map((value) => ({ value, label: t(`live.sources.${value}`) }))}
              error={errors.source?.message}
              {...register('source')}
            />
            {source === 'Camera' ? (
              <CheckboxField label={t('live.recordingEnabled')} description={t('live.recordingHint')} className="sm:col-span-2" {...register('recordingEnabled')} />
            ) : (
              <>
                <TextField
                  label={t('live.externalUrl')}
                  dir="ltr"
                  inputMode="url"
                  required
                  placeholder="https://"
                  hint={t('live.externalHint')}
                  error={errors.externalUrl?.message}
                  containerClassName="sm:col-span-2"
                  {...register('externalUrl')}
                />
                <ExternalStreamPreview address={externalUrl} title={titleAr} />
              </>
            )}
            <CheckboxField label={t('live.chatEnabled')} description={t('live.chatHint')} className="sm:col-span-2" {...register('chatEnabled')} />
          </FormSection>

          <FormSection title={t('home.schedule.title')}>
            <TextField label={t('common:fields.startsAt')} type="datetime-local" error={errors.scheduledStartAt?.message} {...register('scheduledStartAt')} />
            <TextField
              label={t('common:fields.endsAt')}
              type="datetime-local"
              hint={source === 'External' ? t('live.scheduleHint') : undefined}
              error={errors.scheduledEndAt?.message}
              {...register('scheduledEndAt')}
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

/** Change where the picture of a broadcast comes from. It works while the broadcast is on air. */
export function SwitchSourceDialog({ broadcast, onClose }: { broadcast: AdminLiveBroadcast; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const applyFieldErrors = useServerFieldErrors();
  const switchSource = useSwitchSource();
  const schema = useMemo(
    () =>
      z
        .object({ source: z.enum(['Camera', 'External']), externalUrl: z.string().trim().max(FIELD_LIMITS.url) })
        .refine((values) => values.source !== 'External' || detectProvider(values.externalUrl) !== null, { path: ['externalUrl'], message: t('common:validation.streamUrl') }),
    [t],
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
    // The dialog proposes the other source: that is what someone who opens it came for.
    defaultValues: { source: broadcast.source === 'Camera' ? 'External' : 'Camera', externalUrl: broadcast.externalUrl ?? '' },
  });

  const [source, externalUrl] = useWatch({ control, name: ['source', 'externalUrl'] });

  const onSubmit = handleSubmit((values) => {
    switchSource.mutate(
      { id: broadcast.id, source: values.source, externalUrl: values.source === 'External' ? values.externalUrl : null },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={t('live.switchTitle')} description={broadcast.title} size="md">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4">
          <FormNotice tone="info">{t('live.switchHint')}</FormNotice>
          <Controller
            control={control}
            name="source"
            render={({ field }) => (
              <SelectField
                label={t('live.source')}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(event) => {
                  if (isBroadcastSource(event.target.value)) {
                    field.onChange(event.target.value satisfies BroadcastSource);
                  }
                }}
                options={BROADCAST_SOURCES.map((value) => ({ value, label: t(`live.sources.${value}`) }))}
              />
            )}
          />
          {source === 'External' ? (
            <>
              <TextField label={t('live.externalUrl')} dir="ltr" inputMode="url" required placeholder="https://" hint={t('live.externalHint')} error={errors.externalUrl?.message} {...register('externalUrl')} />
              <ExternalStreamPreview address={externalUrl} title={broadcast.title} />
            </>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={switchSource.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={switchSource.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** Choose the podcast the recording of an ended broadcast joins as a draft episode. */
export function ConvertRecordingDialog({ broadcast, onClose }: { broadcast: AdminLiveBroadcast; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const podcasts = usePodcastOptions();
  const convert = useConvertRecording();
  const schema = useMemo(() => z.object({ podcastId: z.string().min(1, t('common:validation.required')) }), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { podcastId: '' } });
  const options = podcasts.data ?? [];

  const onSubmit = handleSubmit((values) => {
    convert.mutate(
      { id: broadcast.id, podcastId: values.podcastId },
      {
        onSuccess: (episode) => {
          onClose();
          // The new episode is a draft: its podcast is where it is completed and published.
          void navigate(`/admin/podcasts/${episode.podcastId}`);
        },
      },
    );
  });

  return (
    <Dialog open onClose={onClose} title={t('live.convert')} description={broadcast.title} size="md">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4">
          <FormNotice tone="info">{t('live.convertHint')}</FormNotice>
          {podcasts.isSuccess && options.length === 0 ? (
            <FormNotice>{t('live.noPodcasts')}</FormNotice>
          ) : (
            <SelectField
              label={t('media.usageTypes.Podcast')}
              required
              placeholder={t('common:fields.choose')}
              options={options.map((podcast) => ({ value: podcast.id, label: podcast.title }))}
              error={errors.podcastId?.message}
              {...register('podcastId')}
            />
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={convert.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={convert.isPending} disabled={options.length === 0}>
            {t('live.convert')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
