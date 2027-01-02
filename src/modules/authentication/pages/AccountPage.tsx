import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpenText, CircleHelp, Heart, LayoutDashboard, LibraryBig, Rss, ShieldCheck } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { CountrySelect } from '@/modules/countries';
import { useLibraryCounts } from '@/modules/favorites/hooks/useLibrary';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, LinkButton, SelectField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { FormAlert } from '../components/FormAlert';
import { LoginMethodsSection } from '../components/LoginMethods';
import { PasswordField } from '../components/PasswordField';
import { useChangePassword, useUpdateProfile } from '../hooks/useAuthMutations';
import { useProfilePicture } from '../hooks/useProfilePicture';
import { usePermissions, useSession } from '../hooks/useSession';
import type { CurrentUser } from '../types/auth.types';

function ProfileForm({ user }: { user: CurrentUser }) {
  const { t } = useTranslation(['auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const languages = useContentLanguages();
  const update = useUpdateProfile(t('account.profileSaved'));

  const schema = useMemo(
    () =>
      z.object({
        fullName: rules.requiredText(FIELD_LIMITS.personName),
        phoneNumber: rules.optionalText(FIELD_LIMITS.phone),
        country: rules.optionalText(FIELD_LIMITS.short),
        avatarUrl: rules.optionalUrl(),
        preferredLanguageCode: rules.optionalId(),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isDirty },
    reset,
    resetField,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: user.fullName,
      phoneNumber: user.phoneNumber ?? '',
      country: user.country ?? '',
      avatarUrl: user.avatarUrl ?? '',
      preferredLanguageCode: user.preferredLanguageCode ?? '',
    },
  });

  // The server has already stored the picture: the field follows it without the rest of the form being touched.
  const followPicture = useCallback((saved: CurrentUser) => resetField('avatarUrl', { defaultValue: saved.avatarUrl ?? '' }), [resetField]);
  const picture = useProfilePicture(t('account.profileSaved'), followPicture);

  const languageOptions = (languages.data ?? []).filter((language) => language.isActive).map((language) => ({ value: language.code, label: language.nativeName }));

  if (user.preferredLanguageCode && !languageOptions.some((option) => option.value === user.preferredLanguageCode)) {
    languageOptions.push({ value: user.preferredLanguageCode, label: user.preferredLanguageCode });
  }

  const onSubmit = handleSubmit((values) => {
    update.mutate(
      {
        fullName: values.fullName,
        phoneNumber: emptyToNull(values.phoneNumber),
        country: emptyToNull(values.country),
        avatarUrl: emptyToNull(values.avatarUrl),
        preferredLanguageCode: emptyToNull(values.preferredLanguageCode),
      },
      {
        onSuccess: (saved) =>
          reset({
            fullName: saved.fullName,
            phoneNumber: saved.phoneNumber ?? '',
            country: saved.country ?? '',
            avatarUrl: saved.avatarUrl ?? '',
            preferredLanguageCode: saved.preferredLanguageCode ?? '',
          }),
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label={t('common:fields.fullName')} autoComplete="name" required maxLength={FIELD_LIMITS.personName} error={errors.fullName?.message} {...register('fullName')} />
        <TextField label={t('common:fields.email')} type="email" dir="ltr" className="text-start" value={user.email} readOnly disabled />
        <TextField
          label={t('common:fields.phone')}
          type="tel"
          dir="ltr"
          className="text-start"
          autoComplete="tel"
          maxLength={FIELD_LIMITS.phone}
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <CountrySelect
          label={t('common:fields.country')}
          autoComplete="country"
          emptyLabel={t('common:fields.noCountry')}
          hint={t('account.countryHint')}
          error={errors.country?.message}
          {...register('country')}
        />
        <SelectField
          label={t('common:fields.preferredLanguage')}
          placeholder={t('fields.languageDefault')}
          options={languageOptions}
          error={errors.preferredLanguageCode?.message}
          {...register('preferredLanguageCode')}
        />
        <Controller
          control={control}
          name="avatarUrl"
          render={({ field }) => (
            <ImageUploadField
              label={t('common:fields.avatar')}
              kind="Avatar"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={errors.avatarUrl?.message}
              className="sm:col-span-2"
              uploader={picture.uploader}
              // A picture of the profile as it is saved is taken away on the server; one only typed into the form is just cleared.
              onRemove={user.avatarUrl ? picture.remove : undefined}
              disabled={picture.removing}
            />
          )}
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={update.isPending} disabled={!isDirty}>
          {t('common:actions.save')}
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const { t } = useTranslation(['auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const change = useChangePassword(t('account.passwordChanged'));

  const schema = useMemo(
    () =>
      z
        .object({
          currentPassword: rules.requiredRaw(FIELD_LIMITS.passwordMax),
          newPassword: rules.password(),
          confirmPassword: rules.requiredRaw(FIELD_LIMITS.passwordMax),
        })
        .refine((values) => values.newPassword !== values.currentPassword, {
          path: ['newPassword'],
          message: t('common:validation.passwordSame'),
        })
        .refine((values) => values.newPassword === values.confirmPassword, {
          path: ['confirmPassword'],
          message: t('common:validation.passwordMismatch'),
        }),
    [rules, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit((values) => {
    change.mutate(
      { currentPassword: values.currentPassword, newPassword: values.newPassword },
      { onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
      <p className="flex items-start gap-3 rounded-xl bg-mist/70 p-4 text-base text-ink">
        <ShieldCheck aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
        {t('account.securityNotice')}
      </p>
      <FormAlert error={change.error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <PasswordField
          label={t('fields.currentPassword')}
          autoComplete="current-password"
          required
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <span aria-hidden="true" className="hidden sm:block" />
        <PasswordField
          label={t('fields.newPassword')}
          autoComplete="new-password"
          required
          hint={t('fields.passwordHint')}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <PasswordField
          label={t('fields.confirmPassword')}
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={change.isPending}>
          {t('account.changePassword')}
        </Button>
      </div>
    </form>
  );
}

export function AccountPage() {
  const { t } = useTranslation(['auth', 'navigation', 'common']);
  const { user } = useSession();
  const permissions = usePermissions();
  const format = useFormatters();
  const library = useLibraryCounts();

  if (!user) {
    return null;
  }

  return (
    <>
      <Seo title={t('account.title')} noIndex />
      <PageHero
        title={user.fullName}
        subtitle={t('account.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('account.title') }]}
        eyebrow={user.roles.map((role) => (
          <Badge key={role} tone="onDeep">
            {role}
          </Badge>
        ))}
        actions={
          <>
            <LinkButton to="/account/library" variant="outlineLight" icon={<LibraryBig aria-hidden="true" className="size-5" />}>
              {t('navigation:main.myLibrary')}
            </LinkButton>
            <LinkButton to="/account/courses" variant="outlineLight" icon={<BookOpenText aria-hidden="true" className="size-5" />}>
              {t('navigation:account.myCourses')}
            </LinkButton>
            <LinkButton to="/account/favorites" variant="outlineLight" icon={<Heart aria-hidden="true" className="size-5" />}>
              {t('navigation:account.favorites')}
              <span className="rounded-full bg-white/15 px-2 text-sm">{format.number(library.favorites)}</span>
            </LinkButton>
            <LinkButton to="/account/following" variant="outlineLight" icon={<Rss aria-hidden="true" className="size-5" />}>
              {t('navigation:account.following')}
              <span className="rounded-full bg-white/15 px-2 text-sm">{format.number(library.following)}</span>
            </LinkButton>
            <LinkButton to="/account/questions" variant="outlineLight" icon={<CircleHelp aria-hidden="true" className="size-5" />}>
              {t('navigation:account.myQuestions')}
            </LinkButton>
            {permissions.isStaff ? (
              <LinkButton to="/admin" variant="gold" icon={<LayoutDashboard aria-hidden="true" className="size-5" />}>
                {t('navigation:account.admin')}
              </LinkButton>
            ) : null}
          </>
        }
      />
      <div className="container-page flex max-w-5xl flex-col gap-8 py-10 sm:py-14">
        <dl className="grid gap-4 rounded-2xl border border-line bg-mist/50 p-5 text-base sm:grid-cols-2">
          <div className="flex flex-col">
            <dt className="text-sm font-semibold text-ink-muted">{t('account.memberSince')}</dt>
            <dd className="font-semibold text-ink">{format.date(user.createdAt)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-sm font-semibold text-ink-muted">{t('account.lastLogin')}</dt>
            <dd className="font-semibold text-ink">{user.lastLoginAt ? format.dateTime(user.lastLoginAt) : t('common:state.notProvided')}</dd>
          </div>
        </dl>
        <section className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
          <h2 className="text-2xl font-bold text-primary">{t('account.profileTitle')}</h2>
          <ProfileForm key={user.id} user={user} />
        </section>
        <section className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
          <h2 className="text-2xl font-bold text-primary">{t('methods.title')}</h2>
          <p className="text-base text-ink-muted">{t('methods.subtitle')}</p>
          <LoginMethodsSection />
        </section>
        {user.hasPassword ? (
          <section className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
            <h2 className="text-2xl font-bold text-primary">{t('account.securityTitle')}</h2>
            <PasswordForm />
          </section>
        ) : null}
      </div>
    </>
  );
}
