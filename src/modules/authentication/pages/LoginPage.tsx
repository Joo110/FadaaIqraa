import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { Seo } from '@/shared/components/Seo';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, TextField } from '@/shared/ui';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { FormAlert } from '../components/FormAlert';
import { PasswordField } from '../components/PasswordField';
import { SocialSignIn } from '../components/SocialSignIn';
import { useLogin } from '../hooks/useAuthMutations';

export function LoginPage() {
  const { t } = useTranslation(['auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const login = useLogin();
  const [searchParams] = useSearchParams();
  const returnUrl = searchParams.get('returnUrl');
  const registerPath = returnUrl ? `/register?returnUrl=${encodeURIComponent(returnUrl)}` : '/register';

  const schema = useMemo(
    () =>
      z.object({
        email: rules.email(),
        password: rules.requiredRaw(FIELD_LIMITS.passwordMax),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, { onError: (error) => applyFieldErrors(error, setError) });
  });

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t('login.title')} noIndex />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-primary sm:text-4xl">{t('login.title')}</h1>
        <div className="gold-rule" />
        <p className="text-lg text-ink-muted">{t('login.subtitle')}</p>
      </header>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
        <FormAlert error={login.error} />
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
        <PasswordField label={t('common:fields.password')} autoComplete="current-password" required error={errors.password?.message} {...register('password')} />
        <Button type="submit" variant="primary" size="lg" fullWidth loading={login.isPending}>
          {t('login.submit')}
        </Button>
      </form>
      <SocialSignIn />
      <p className="text-base text-ink-muted">
        {t('login.noAccount')}{' '}
        <Link to={registerPath} className="font-bold text-primary hover:underline">
          {t('login.registerLink')}
        </Link>
      </p>
      <p className="text-sm text-ink-muted">{t('session.storageNotice')}</p>
    </div>
  );
}
