import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { CountrySelect } from '@/modules/countries';
import { CountryMultiField } from '@/modules/countries/components/CountryMultiField';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { LanguageChoiceField, MAX_SPOKEN_LANGUAGES } from '@/shared/components/LanguageChoiceField';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveRepresentative } from '../hooks/useRepresentatives';
import type { AdminRepresentative } from '../types/representative.types';

import { MAX_COUNTRIES } from './ApplicationDialog';

export interface RepresentativeFormDialogProps {
  /** The representative to change; `null` appoints a member without an application. */
  representative: AdminRepresentative | null;
  onClose: () => void;
}

export function RepresentativeFormDialog({ representative, onClose }: RepresentativeFormDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveRepresentative();
  const isNew = representative === null;

  const schema = useMemo(
    () =>
      z.object({
        userEmail: isNew ? rules.email() : z.string(),
        displayName: rules.requiredText(FIELD_LIMITS.personName),
        slug: rules.optionalSlug(),
        photoUrl: rules.optionalUrl(),
        countryCode: rules.requiredId(),
        countryCodes: z.array(z.string()).max(MAX_COUNTRIES),
        city: rules.optionalText(FIELD_LIMITS.short),
        roleTitle: rules.optionalText(FIELD_LIMITS.title),
        bio: rules.optionalText(FIELD_LIMITS.profileText),
        languages: z.array(z.string()).max(MAX_SPOKEN_LANGUAGES),
        expertise: rules.optionalText(FIELD_LIMITS.summary),
        responsibilities: rules.optionalText(FIELD_LIMITS.profileText),
        publicContact: rules.optionalText(FIELD_LIMITS.reference),
        showContact: z.boolean(),
        isVerified: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
      }),
    [rules, isNew],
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
      userEmail: representative?.userEmail ?? '',
      displayName: representative?.displayName ?? '',
      slug: representative?.slug ?? '',
      photoUrl: representative?.photoUrl ?? '',
      countryCode: representative?.countryCode ?? '',
      countryCodes: representative?.countryCodes ?? [],
      city: representative?.city ?? '',
      roleTitle: representative?.roleTitle ?? '',
      bio: representative?.bio ?? '',
      languages: representative?.languages ?? [],
      expertise: representative?.expertise ?? '',
      responsibilities: representative?.responsibilities ?? '',
      publicContact: representative?.publicContact ?? '',
      showContact: representative?.showContact ?? false,
      isVerified: representative?.isVerified ?? false,
      displayOrder: representative?.displayOrder ?? 0,
    },
  });

  const [countryCode, showContact] = useWatch({ control, name: ['countryCode', 'showContact'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: representative?.id ?? null,
        request: {
          userEmail: isNew ? values.userEmail : undefined,
          displayName: values.displayName,
          slug: emptyToNull(values.slug),
          photoUrl: emptyToNull(values.photoUrl),
          countryCode: values.countryCode,
          // The home country is always one of the countries a representative covers; the API puts it first.
          countryCodes: values.countryCodes.filter((code) => code !== values.countryCode),
          city: emptyToNull(values.city),
          roleTitle: emptyToNull(values.roleTitle),
          bio: emptyToNull(values.bio),
          languages: values.languages,
          expertise: emptyToNull(values.expertise),
          responsibilities: emptyToNull(values.responsibilities),
          publicContact: emptyToNull(values.publicContact),
          showContact: values.showContact,
          isVerified: values.isVerified,
          displayOrder: values.displayOrder,
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={isNew ? t('representatives.appoint') : t('representatives.edit')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('representatives.sections.account')}>
            {isNew ? (
              <>
                <TextField
                  label={t('representatives.form.userEmail')}
                  type="email"
                  dir="ltr"
                  className="text-start"
                  required
                  maxLength={FIELD_LIMITS.email}
                  hint={t('representatives.form.userEmailHint')}
                  error={errors.userEmail?.message}
                  containerClassName="sm:col-span-2"
                  {...register('userEmail')}
                />
                <FormNotice tone="info" className="sm:col-span-2">
                  {t('representatives.form.roleNotice')}
                </FormNotice>
              </>
            ) : (
              <p className="text-base text-ink sm:col-span-2">
                <span className="font-semibold">
                  <bdi>{representative.userName}</bdi>
                </span>
                <span aria-hidden="true"> · </span>
                <bdi dir="ltr">{representative.userEmail}</bdi>
              </p>
            )}
          </FormSection>

          <FormSection title={t('representatives.sections.profile')}>
            <TextField
              label={t('representatives.form.displayName')}
              required
              maxLength={FIELD_LIMITS.personName}
              error={errors.displayName?.message}
              {...register('displayName')}
            />
            <TextField
              label={t('representatives.form.roleTitle')}
              maxLength={FIELD_LIMITS.title}
              hint={t('representatives.form.roleTitleHint')}
              error={errors.roleTitle?.message}
              {...register('roleTitle')}
            />
            <CountrySelect
              label={t('representatives.form.homeCountry')}
              required
              emptyLabel={t('common:fields.choose')}
              error={errors.countryCode?.message}
              {...register('countryCode')}
            />
            <TextField label={t('common:fields.city')} maxLength={FIELD_LIMITS.short} error={errors.city?.message} {...register('city')} />
            <Controller
              control={control}
              name="countryCodes"
              render={({ field }) => (
                <CountryMultiField
                  legend={t('representatives.form.countries')}
                  hint={t('representatives.form.countriesHint')}
                  addLabel={t('representatives.form.addCountry')}
                  value={field.value}
                  onChange={field.onChange}
                  fixed={countryCode || undefined}
                  max={MAX_COUNTRIES}
                  error={errors.countryCodes?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <TextField
              label={t('common:fields.slug')}
              dir="ltr"
              maxLength={FIELD_LIMITS.slug}
              hint={t('representatives.form.slugHint')}
              error={errors.slug?.message}
              containerClassName="sm:col-span-2"
              {...register('slug')}
            />
            <TextAreaField
              label={t('representatives.form.bio')}
              rows={5}
              maxLength={FIELD_LIMITS.profileText}
              error={errors.bio?.message}
              containerClassName="sm:col-span-2"
              {...register('bio')}
            />
            <TextAreaField
              label={t('representatives.form.expertise')}
              rows={3}
              maxLength={FIELD_LIMITS.summary}
              error={errors.expertise?.message}
              containerClassName="sm:col-span-2"
              {...register('expertise')}
            />
            <TextAreaField
              label={t('representatives.form.responsibilities')}
              rows={4}
              maxLength={FIELD_LIMITS.profileText}
              error={errors.responsibilities?.message}
              containerClassName="sm:col-span-2"
              {...register('responsibilities')}
            />
            <Controller
              control={control}
              name="languages"
              render={({ field }) => (
                <LanguageChoiceField
                  legend={t('representatives.form.languages')}
                  value={field.value}
                  onChange={field.onChange}
                  max={MAX_SPOKEN_LANGUAGES}
                  error={errors.languages?.message}
                  className="sm:col-span-2"
                />
              )}
            />
            <Controller
              control={control}
              name="photoUrl"
              render={({ field }) => (
                <ImageUploadField
                  label={t('representatives.form.photo')}
                  kind="Avatar"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.photoUrl?.message}
                  className="sm:col-span-2"
                />
              )}
            />
          </FormSection>

          <FormSection title={t('representatives.sections.publishing')}>
            <TextField
              label={t('representatives.form.publicContact')}
              maxLength={FIELD_LIMITS.reference}
              hint={t('representatives.form.publicContactHint')}
              error={errors.publicContact?.message}
              containerClassName="sm:col-span-2"
              {...register('publicContact')}
            />
            <CheckboxField label={t('representatives.form.showContact')} description={t('representatives.form.showContactHint')} {...register('showContact')} />
            <CheckboxField label={t('common:fields.verified')} description={t('representatives.form.verifiedHint')} {...register('isVerified')} />
            <TextField
              label={t('common:fields.displayOrder')}
              type="number"
              inputMode="numeric"
              min={0}
              required
              error={errors.displayOrder?.message}
              {...register('displayOrder', { valueAsNumber: true })}
            />
            {showContact ? null : (
              <FormNotice tone="info" className="sm:col-span-2">
                {t('representatives.form.contactHidden')}
              </FormNotice>
            )}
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
