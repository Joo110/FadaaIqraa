import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { findLanguage } from '@/i18n/languages';
import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { Seo } from '@/shared/components/Seo';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, TextField } from '@/shared/ui';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { FormAlert } from '../components/FormAlert';
import { PasswordField } from '../components/PasswordField';
import { SocialSignIn } from '../components/SocialSignIn';
import { useRegister } from '../hooks/useAuthMutations';

export function RegisterPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const registerAccount = useRegister();
  const settings = usePublicSettings();
  const [searchParams] = useSearchParams();
  const returnUrl = searchParams.get('returnUrl');
  const loginPath = returnUrl ? `/login?returnUrl=${encodeURIComponent(returnUrl)}` : '/login';

  const schema = useMemo(
    () =>
      z
        .object({
          fullName: rules.requiredText(FIELD_LIMITS.personName),
          email: rules.email(),
          password: rules.password(),
          confirmPassword: rules.requiredRaw(FIELD_LIMITS.passwordMax),
        })
        .refine((values) => values.password === values.confirmPassword, {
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
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit((values) => {
    const uiCode = findLanguage(i18n.language).backendCode;
    const supported = settings.data?.supportedLanguages.some((language) => language.code === uiCode) ?? false;

    registerAccount.mutate(
      {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        preferredLanguageCode: supported ? uiCode : null,
      },
      { onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t('register.title')} noIndex />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-primary sm:text-4xl">{t('register.title')}</h1>
        <div className="gold-rule" />
        <p className="text-lg text-ink-muted">{t('register.subtitle')}</p>
      </header>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
        <FormAlert error={registerAccount.error} />
        <TextField
          label={t('common:fields.fullName')}
          autoComplete="name"
          required
          maxLength={FIELD_LIMITS.personName}
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <TextField
          label={t('common:fields.email')}
          type="email"
          dir="ltr"
          className="text-start"
          autoComplete="email"
          inputMode="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label={t('common:fields.password')}
          autoComplete="new-password"
          required
          hint={t('fields.passwordHint')}
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label={t('fields.confirmPassword')}
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" variant="primary" size="lg" fullWidth loading={registerAccount.isPending}>
          {t('register.submit')}
        </Button>
      </form>
      <SocialSignIn />
      <p className="text-base text-ink-muted">
        {t('register.haveAccount')}{' '}
        <Link to={loginPath} className="font-bold text-primary hover:underline">
          {t('register.loginLink')}
        </Link>
      </p>
    </div>
  );
}
