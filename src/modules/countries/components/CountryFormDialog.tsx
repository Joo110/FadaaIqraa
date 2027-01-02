import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { ImageUploadField } from '@/modules/mediaLibrary';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { CountryField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, ErrorState, PageLoader, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useAdminCountry, useSaveCountry } from '../hooks/useAdminCountries';
import { CONTINENTS } from '../types/country.types';
import type { AdminCountry } from '../types/country.types';

import { CountryFlag } from './CountryFlag';

const TRANSLATION_KEYS: readonly CountryField[] = ['name', 'intro', 'announcement'];
const PINNED: readonly string[] = ['en'];
const CODE_PATTERN = /^[A-Za-z]{2}$/;

function CountryForm({ country, onClose }: { country: AdminCountry | null; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().country;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveCountry();

  const schema = useMemo(
    () =>
      z
        .object({
          code: z.string().trim().regex(CODE_PATTERN, t('common:validation.countryCode')),
          slug: rules.optionalSlug(),
          nameAr: rules.requiredText(FIELD_LIMITS.countryName),
          introAr: rules.optionalText(FIELD_LIMITS.description),
          announcementAr: rules.optionalText(FIELD_LIMITS.announcement),
          continent: z.enum(CONTINENTS),
          isActive: z.boolean(),
          isFeatured: z.boolean(),
          displayOrder: rules.nonNegativeInt(),
          coverImageUrl: rules.optionalUrl(),
          translations: translationsSchema(translationFields, messages),
        })
        // The English name is the one every language without a name of its own falls back to, and the page address is made from it.
        .refine((values) => values.translations.some((entry) => entry.languageCode === 'en' && entry.name.trim() !== ''), {
          path: ['translations'],
          message: t('countries.englishNameRequired'),
        }),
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
      code: country?.code ?? '',
      slug: country?.slug ?? '',
      nameAr: country?.nameAr ?? '',
      introAr: country?.introAr ?? '',
      announcementAr: country?.announcementAr ?? '',
      continent: country?.continent ?? 'Asia',
      isActive: country?.isActive ?? true,
      isFeatured: country?.isFeatured ?? false,
      displayOrder: country?.displayOrder ?? 0,
      coverImageUrl: country?.coverImageUrl ?? '',
      translations: toTranslationFormValues(
        // The list of a country read without its translations still knows its English name.
        country ? (country.translations ?? [{ languageCode: 'en', name: country.nameEn }]) : [],
        TRANSLATION_KEYS,
        'ar',
      ),
    },
  });

  const [code, nameAr, introAr, announcementAr] = useWatch({ control, name: ['code', 'nameAr', 'introAr', 'announcementAr'] });

  const onSubmit = handleSubmit((values) => {
    const translations = toTranslationPayload(values.translations, TRANSLATION_KEYS);

    save.mutate(
      {
        id: country?.id ?? null,
        request: {
          code: country ? undefined : values.code.toUpperCase(),
          slug: emptyToNull(values.slug),
          nameAr: values.nameAr,
          nameEn: translations.find((entry) => entry.languageCode === 'en')?.name ?? '',
          continent: values.continent,
          isActive: values.isActive,
          isFeatured: values.isFeatured,
          displayOrder: values.displayOrder,
          coverImageUrl: emptyToNull(values.coverImageUrl),
          introAr: emptyToNull(values.introAr),
          announcementAr: emptyToNull(values.announcementAr),
          translations,
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-8">
        <FormSection title={t('countries.sections.identity')}>
          <div className="flex items-end gap-3">
            <CountryFlag code={CODE_PATTERN.test(code) ? code : ''} eager className="mb-1.5 w-12" />
            <TextField
              label={t('countries.code')}
              dir="ltr"
              required
              maxLength={2}
              readOnly={Boolean(country)}
              hint={country ? t('countries.codeFixed') : t('countries.codeHint')}
              error={errors.code?.message}
              containerClassName="min-w-0 flex-1"
              className="uppercase read-only:bg-mist/60 read-only:text-ink-muted"
              {...register('code')}
            />
          </div>
          <SelectField
            label={t('countries.continent')}
            required
            options={CONTINENTS.map((value) => ({ value, label: t(`common:enums.continent.${value}`) }))}
            error={errors.continent?.message}
            {...register('continent')}
          />
          <TextField label={t('common:fields.nameAr')} required maxLength={FIELD_LIMITS.countryName} error={errors.nameAr?.message} {...register('nameAr')} />
          <TextField
            label={t('common:fields.slug')}
            dir="ltr"
            maxLength={FIELD_LIMITS.slug}
            hint={t('countries.slugHint')}
            error={errors.slug?.message}
            {...register('slug')}
          />
        </FormSection>

        <FormSection title={t('countries.sections.page')}>
          <TextAreaField
            label={t('countries.introAr')}
            rows={5}
            maxLength={FIELD_LIMITS.description}
            error={errors.introAr?.message}
            containerClassName="sm:col-span-2"
            {...register('introAr')}
          />
          <TextAreaField
            label={t('countries.announcementAr')}
            rows={2}
            maxLength={FIELD_LIMITS.announcement}
            hint={t('countries.announcementHint')}
            error={errors.announcementAr?.message}
            containerClassName="sm:col-span-2"
            {...register('announcementAr')}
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
        </FormSection>

        <TranslationsField
          control={control}
          name="translations"
          fields={translationFields}
          sourceLanguageCode="ar"
          source={{ name: nameAr, intro: introAr, announcement: announcementAr }}
          pinned={PINNED}
          description={t('countries.translationsHint')}
        />

        <FormSection title={t('countries.sections.publishing')}>
          <CheckboxField label={t('common:fields.visible')} description={t('countries.visibleHint')} {...register('isActive')} />
          <CheckboxField label={t('common:fields.featured')} description={t('countries.featuredHint')} {...register('isFeatured')} />
          <TextField
            label={t('common:fields.displayOrder')}
            type="number"
            inputMode="numeric"
            min={0}
            required
            hint={t('countries.orderHint')}
            error={errors.displayOrder?.message}
            {...register('displayOrder', { valueAsNumber: true })}
          />
          {country && country.contentCount + country.channelCount + country.peopleCount + country.representativeCount > 0 ? (
            <FormNotice tone="info" className="sm:col-span-2">
              {t('countries.inUseNotice')}
            </FormNotice>
          ) : null}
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
  );
}

export interface CountryFormDialogProps {
  /** The country to change; `null` adds a territory the list does not have. */
  countryId: string | null;
  onClose: () => void;
}

export function CountryFormDialog({ countryId, onClose }: CountryFormDialogProps) {
  const { t } = useTranslation('admin');
  const country = useAdminCountry(countryId);

  return (
    <Dialog open onClose={onClose} title={countryId ? t('countries.edit') : t('countries.add')} size="lg">
      {countryId && country.isPending ? (
        <DialogBody>
          <PageLoader />
        </DialogBody>
      ) : countryId && country.isError ? (
        <DialogBody>
          <ErrorState error={country.error} onRetry={() => void country.refetch()} />
        </DialogBody>
      ) : (
        <CountryForm key={country.data?.id ?? 'new'} country={countryId ? (country.data ?? null) : null} onClose={onClose} />
      )}
    </Dialog>
  );
}
