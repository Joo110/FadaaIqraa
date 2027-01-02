import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useAdminContentList } from '@/modules/content/hooks/useAdminContent';
import { useBroadcasts } from '@/modules/live/hooks/useLive';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { FormSection } from '@/shared/components/admin/FormSection';
import { TargetLanguagesField } from '@/shared/components/admin/TargetLanguagesField';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, CheckboxField, Dialog, DialogBody, DialogFooter, ErrorState, IconButton, SelectField, Spinner, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveBanner } from '../hooks/useAdminHome';
import { HERO_LAYOUTS } from '../types/home.types';
import type { AdminHeroBanner, HeroLayout } from '../types/home.types';

import { endsAfterStart, ScheduleFields } from './ScheduleFields';

type FeaturedKind = 'none' | 'content' | 'broadcast';

interface FeaturedItem {
  id: string;
  title: string;
}

const SEARCH_RESULTS = 6;
/** How many broadcasts the list offers: the ones on air and coming up first, which are the ones a banner announces. */
const BROADCAST_CHOICES = 50;

function isHeroLayout(value: string): value is HeroLayout {
  return (HERO_LAYOUTS as readonly string[]).includes(value);
}

/** The search that chooses the published item a banner features. Only for people who may see the content list. */
function FeaturedItemSearch({ chosenId, onChoose }: { chosenId: string | null; onChoose: (item: FeaturedItem) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim(), 300);
  const results = useAdminContentList({ search: term || undefined, status: 'Published', sort: 'Latest', page: 1, pageSize: SEARCH_RESULTS });

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-mist/60 p-4">
      <TextField label={t('home.rows.search')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      {results.isPending ? (
        <div className="flex justify-center py-3">
          <Spinner />
        </div>
      ) : results.isError ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : results.data.items.length === 0 ? (
        <p className="text-base text-ink-muted">{t('common:state.emptyFiltered')}</p>
      ) : (
        <ul aria-label={t('home.rows.search')} className="flex flex-col gap-2">
          {results.data.items.map((content) => (
            <li key={content.id} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span dir="auto" className="truncate text-base text-ink">
                  {content.title}
                </span>
                <span>
                  <Badge tone="neutral">{t(`common:enums.contentType.${content.type}`)}</Badge>
                </span>
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={chosenId === content.id}
                aria-label={t('home.banners.chooseItem', { title: content.title })}
                onClick={() => onChoose({ id: content.id, title: content.title })}
              >
                {t('home.banners.choose')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The published item a banner features: the one that is chosen, and a search to choose another. */
function FeaturedItemPicker({ item, onChange, error }: { item: FeaturedItem | null; onChange: (item: FeaturedItem | null) => void; error?: string }) {
  const { t } = useTranslation('admin');
  const permissions = usePermissions();

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      {item ? (
        <p className="flex items-center gap-3 rounded-xl border border-primary/40 bg-mist/60 px-3 py-2">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm text-ink-muted">{t('home.banners.chosen')}</span>
            <span dir="auto" className="truncate text-base font-semibold text-ink">
              {item.title}
            </span>
          </span>
          <IconButton label={t('home.banners.clearItem')} onClick={() => onChange(null)}>
            <X aria-hidden="true" className="size-5" />
          </IconButton>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {permissions.has(PERMISSIONS.contentView) ? <FeaturedItemSearch chosenId={item?.id ?? null} onChoose={onChange} /> : null}
    </div>
  );
}

export function HeroBannerDialog({ banner, onClose }: { banner: AdminHeroBanner | null; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().banner;
  const applyFieldErrors = useServerFieldErrors();
  const stations = useStationOptions();
  const broadcasts = useBroadcasts({ page: 1, pageSize: BROADCAST_CHOICES });
  const save = useSaveBanner();
  const [featured, setFeatured] = useState<FeaturedKind>(banner?.contentItemId ? 'content' : banner?.liveBroadcastId ? 'broadcast' : 'none');
  const [item, setItem] = useState<FeaturedItem | null>(banner?.contentItemId ? { id: banner.contentItemId, title: banner.contentTitle ?? '' } : null);
  const [itemError, setItemError] = useState<string | undefined>(undefined);
  const [targetLanguages, setTargetLanguages] = useState<string[]>(banner?.targetLanguages ?? []);

  const schema = useMemo(
    () =>
      z
        .object({
          titleAr: rules.requiredText(FIELD_LIMITS.name),
          descriptionAr: rules.optionalText(FIELD_LIMITS.summary),
          translations: translationsSchema(translationFields, messages),
          imageUrl: rules.optionalUrl(),
          mobileImageUrl: rules.optionalUrl(),
          previewVideoUrl: rules.optionalUrl(),
          layout: z.string(),
          liveBroadcastId: rules.optionalId(),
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
      mobileImageUrl: banner?.mobileImageUrl ?? '',
      previewVideoUrl: banner?.previewVideoUrl ?? '',
      layout: banner?.layout ?? 'Cinematic',
      liveBroadcastId: banner?.liveBroadcastId ?? '',
      stationId: banner?.stationId ?? '',
      watchUrl: banner?.watchUrl ?? '',
      moreUrl: banner?.moreUrl ?? '',
      startsAt: toDateInputValue(banner?.startsAt),
      endsAt: toDateInputValue(banner?.endsAt),
      isActive: banner?.isActive ?? true,
    },
  });

  const [titleAr, descriptionAr] = useWatch({ control, name: ['titleAr', 'descriptionAr'] });

  // Only broadcasts visitors can open are offered; the one the banner already features stays in the list whatever its state.
  const broadcastOptions = useMemo(() => {
    const options = (broadcasts.data?.items ?? []).map((broadcast) => ({ value: broadcast.id, label: broadcast.title }));

    return banner?.liveBroadcastId && !options.some((option) => option.value === banner.liveBroadcastId)
      ? [{ value: banner.liveBroadcastId, label: banner.broadcastTitle ?? banner.liveBroadcastId }, ...options]
      : options;
  }, [broadcasts.data, banner]);

  const onSubmit = handleSubmit((values) => {
    if (featured === 'content' && !item) {
      setItemError(t('home.banners.itemRequired'));

      return;
    }

    save.mutate(
      {
        id: banner?.id ?? null,
        request: {
          titleAr: values.titleAr,
          descriptionAr: emptyToNull(values.descriptionAr),
          imageUrl: emptyToNull(values.imageUrl),
          mobileImageUrl: emptyToNull(values.mobileImageUrl),
          previewVideoUrl: emptyToNull(values.previewVideoUrl),
          layout: isHeroLayout(values.layout) ? values.layout : 'Cinematic',
          contentItemId: featured === 'content' ? (item?.id ?? null) : null,
          liveBroadcastId: featured === 'broadcast' ? emptyToNull(values.liveBroadcastId) : null,
          targetLanguages,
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
            <SelectField
              label={t('home.banners.layout')}
              options={HERO_LAYOUTS.map((value) => ({ value, label: t(`home.banners.layouts.${value}`) }))}
              error={errors.layout?.message}
              containerClassName="sm:col-span-2"
              {...register('layout')}
            />
            <Controller
              control={control}
              name="mobileImageUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('home.banners.mobileImage')}
                  kind="Banner"
                  // A phone held upright shows the banner taller than wide.
                  aspect={4 / 5}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.mobileImageUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <p className="-mt-2 text-sm text-ink-muted sm:col-span-2">{t('home.banners.mobileImageHint')}</p>
            <TextField
              label={t('home.banners.previewVideo')}
              dir="ltr"
              placeholder="https://"
              hint={t('home.banners.previewVideoHint')}
              error={errors.previewVideoUrl?.message}
              containerClassName="sm:col-span-2"
              {...register('previewVideoUrl')}
            />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: titleAr, description: descriptionAr }} />

          <FormSection title={t('home.banners.featured')}>
            <p className="text-sm text-ink-muted sm:col-span-2">{t('home.banners.featuredHint')}</p>
            <SelectField
              label={t('home.banners.featured')}
              options={[
                { value: 'none', label: t('home.banners.featuredNothing') },
                { value: 'content', label: t('home.banners.featuredContent') },
                { value: 'broadcast', label: t('home.banners.featuredBroadcast') },
              ]}
              value={featured}
              onChange={(event) => {
                setFeatured(event.target.value as FeaturedKind);
                setItemError(undefined);
              }}
              containerClassName="sm:col-span-2"
            />
            {featured === 'content' ? (
              <FeaturedItemPicker
                item={item}
                error={itemError}
                onChange={(next) => {
                  setItem(next);
                  setItemError(undefined);
                }}
              />
            ) : null}
            {featured === 'broadcast' ? (
              <SelectField
                label={t('home.banners.broadcast')}
                required
                placeholder={t('common:fields.choose')}
                options={broadcastOptions}
                error={errors.liveBroadcastId?.message}
                containerClassName="sm:col-span-2"
                {...register('liveBroadcastId')}
              />
            ) : null}
          </FormSection>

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

          <FormSection title={t('home.audience.title')}>
            <TargetLanguagesField value={targetLanguages} onChange={setTargetLanguages} className="sm:col-span-2" />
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
