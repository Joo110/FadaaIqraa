import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { CountrySelect } from '@/modules/countries';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { LanguageChoiceField, MAX_SPOKEN_LANGUAGES } from '@/shared/components/LanguageChoiceField';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import type { ProfileField } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, ErrorState, PageLoader, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useAdminPerson, useSavePerson } from '../hooks/usePeople';
import { PERSON_TYPES } from '../types/people.types';
import type { AdminPerson } from '../types/people.types';

const TRANSLATION_KEYS: readonly ProfileField[] = ['name', 'specialization', 'description'];
const PINNED: readonly string[] = ['en'];

function PersonForm({ person, onClose }: { person: AdminPerson | null; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().profile;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSavePerson();

  const schema = useMemo(
    () =>
      z.object({
        nameAr: rules.requiredText(FIELD_LIMITS.personName),
        slug: rules.optionalSlug(),
        type: z.enum(PERSON_TYPES),
        specializationAr: rules.optionalText(FIELD_LIMITS.title),
        bioAr: rules.optionalText(FIELD_LIMITS.description),
        photoUrl: rules.optionalUrl(),
        countryCode: z.string(),
        languages: z.array(z.string()).max(MAX_SPOKEN_LANGUAGES),
        isPublished: z.boolean(),
        isFeatured: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
        translations: translationsSchema(translationFields, messages),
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
      nameAr: person?.nameAr ?? '',
      slug: person?.slug ?? '',
      type: person?.type ?? 'Scholar',
      specializationAr: person?.specializationAr ?? '',
      bioAr: person?.bioAr ?? '',
      photoUrl: person?.photoUrl ?? '',
      countryCode: person?.countryCode ?? '',
      languages: person?.languages ?? ['ar'],
      isPublished: person?.isPublished ?? true,
      isFeatured: person?.isFeatured ?? false,
      displayOrder: person?.displayOrder ?? 0,
      translations: toTranslationFormValues(person?.translations, TRANSLATION_KEYS, 'ar'),
    },
  });

  const [nameAr, specializationAr, bioAr] = useWatch({ control, name: ['nameAr', 'specializationAr', 'bioAr'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: person?.id ?? null,
        request: {
          nameAr: values.nameAr,
          slug: emptyToNull(values.slug),
          type: values.type,
          specializationAr: emptyToNull(values.specializationAr),
          bioAr: emptyToNull(values.bioAr),
          photoUrl: emptyToNull(values.photoUrl),
          countryCode: emptyToNull(values.countryCode),
          languages: values.languages,
          isPublished: values.isPublished,
          isFeatured: values.isFeatured,
          displayOrder: values.displayOrder,
          translations: toTranslationPayload(values.translations, TRANSLATION_KEYS),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-8">
        <FormSection title={t('people.sections.identity')}>
          <TextField label={t('common:fields.nameAr')} required maxLength={FIELD_LIMITS.personName} error={errors.nameAr?.message} {...register('nameAr')} />
          <SelectField
            label={t('people.kind')}
            required
            options={PERSON_TYPES.map((value) => ({ value, label: t(`common:enums.personType.${value}`) }))}
            error={errors.type?.message}
            {...register('type')}
          />
          <TextField
            label={t('common:fields.specializationAr')}
            maxLength={FIELD_LIMITS.title}
            error={errors.specializationAr?.message}
            containerClassName="sm:col-span-2"
            {...register('specializationAr')}
          />
          <CountrySelect label={t('common:fields.country')} emptyLabel={t('common:fields.noCountry')} error={errors.countryCode?.message} {...register('countryCode')} />
          <TextField
            label={t('common:fields.slug')}
            dir="ltr"
            maxLength={FIELD_LIMITS.slug}
            hint={t('people.slugHint')}
            error={errors.slug?.message}
            {...register('slug')}
          />
          <TextAreaField
            label={t('people.bioAr')}
            rows={6}
            maxLength={FIELD_LIMITS.description}
            error={errors.bioAr?.message}
            containerClassName="sm:col-span-2"
            {...register('bioAr')}
          />
          <Controller
            control={control}
            name="languages"
            render={({ field }) => (
              <LanguageChoiceField
                legend={t('people.languages')}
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
                label={t('people.photo')}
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

        <TranslationsField
          control={control}
          name="translations"
          fields={translationFields}
          sourceLanguageCode="ar"
          source={{ name: nameAr, specialization: specializationAr, description: bioAr }}
          pinned={PINNED}
        />

        <FormSection title={t('people.sections.publishing')}>
          <CheckboxField label={t('people.published')} description={t('people.publishedHint')} {...register('isPublished')} />
          <CheckboxField label={t('common:fields.featured')} description={t('people.featuredHint')} {...register('isFeatured')} />
          <TextField
            label={t('common:fields.displayOrder')}
            type="number"
            inputMode="numeric"
            min={0}
            required
            error={errors.displayOrder?.message}
            {...register('displayOrder', { valueAsNumber: true })}
          />
          <FormNotice tone="info" className="sm:col-span-2">
            {t('people.verificationNotice')}
          </FormNotice>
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

export interface PersonFormDialogProps {
  /** The profile to change; `null` adds one. */
  personId: string | null;
  onClose: () => void;
}

export function PersonFormDialog({ personId, onClose }: PersonFormDialogProps) {
  const { t } = useTranslation('admin');
  const person = useAdminPerson(personId ?? undefined);

  return (
    <Dialog open onClose={onClose} title={personId ? t('people.edit') : t('people.add')} size="lg">
      {personId && person.isPending ? (
        <DialogBody>
          <PageLoader />
        </DialogBody>
      ) : personId && person.isError ? (
        <DialogBody>
          <ErrorState error={person.error} onRetry={() => void person.refetch()} />
        </DialogBody>
      ) : (
        <PersonForm key={person.data?.id ?? 'new'} person={personId ? (person.data ?? null) : null} onClose={onClose} />
      )}
    </Dialog>
  );
}
