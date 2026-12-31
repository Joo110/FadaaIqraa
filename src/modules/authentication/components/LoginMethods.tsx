import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Link2, ShieldCheck, Unlink } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { QueryState } from '@/shared/components/QueryState';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, ConfirmDialog } from '@/shared/ui';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useExternalOptions, useLinkLogin, useLoginMethods, useSetPassword, useUnlinkLogin } from '../hooks/useExternalAuth';
import { EXTERNAL_PROVIDERS } from '../types/auth.types';
import type { ExternalProvider, LinkedLogin, LoginMethods, ProviderProof } from '../types/auth.types';
import { FormAlert } from './FormAlert';
import { PasswordField } from './PasswordField';
import { ProviderButtons } from './ProviderButtons';

function SetPasswordForm({ methods }: { methods: LoginMethods }) {
  const { t } = useTranslation(['auth', 'common']);
  const rules = useValidationRules();
  const setPassword = useSetPassword(t('methods.passwordSet'));
  const [chosen, setChosen] = useState<string | null>(null);
  const linked = methods.logins.map((login) => login.provider);

  const schema = useMemo(
    () =>
      z
        .object({
          newPassword: rules.password(),
          confirmPassword: rules.requiredRaw(FIELD_LIMITS.passwordMax),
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
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { newPassword: '', confirmPassword: '' } });

  const onSubmit = handleSubmit((values) => setChosen(values.newPassword));

  const onProof = (proof: ProviderProof) => {
    if (chosen) {
      setPassword.mutate({ ...proof, newPassword: chosen });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-start gap-3 rounded-xl bg-mist/70 p-4 text-base text-ink">
        <KeyRound aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
        {t('methods.setPasswordHint')}
      </p>
      <FormAlert error={setPassword.error} />
      {chosen === null ? (
        <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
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
            <Button type="submit" variant="primary">
              {t('methods.continue')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="flex items-start gap-3 text-base text-ink">
            <ShieldCheck aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
            {t('methods.confirmIdentity')}
          </p>
          <ProviderButtons only={linked} onProof={onProof} disabled={setPassword.isPending} className="max-w-sm" />
          <div>
            <Button variant="ghost" size="sm" onClick={() => setChosen(null)} disabled={setPassword.isPending}>
              {t('common:actions.back')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProviderRow({ provider, login, canLink }: { provider: ExternalProvider; login: LinkedLogin | undefined; canLink: boolean }) {
  const { t } = useTranslation(['auth', 'common']);
  const format = useFormatters();
  const link = useLinkLogin(t('methods.linked', { provider }));
  const unlink = useUnlinkLogin(t('methods.unlinked', { provider }));
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
            <bdi>{provider}</bdi>
            <Badge tone={login ? 'green' : 'neutral'}>{t(login ? 'methods.connected' : 'methods.notConnected')}</Badge>
          </p>
          {login ? (
            <p className="text-sm text-ink-muted">
              {login.email ? (
                <bdi dir="ltr" className="break-all font-semibold text-ink">
                  {login.email}
                </bdi>
              ) : null}
              {login.isPrivateEmail ? <span className="block">{t('methods.privateEmail')}</span> : null}
              <span className="block">{t('methods.lastUsed', { date: format.date(login.lastUsedAt) })}</span>
            </p>
          ) : null}
        </div>
        {login ? (
          <Button variant="outline" size="sm" icon={<Unlink aria-hidden="true" className="size-4" />} onClick={() => setConfirming(true)}>
            {t('methods.unlink')}
          </Button>
        ) : null}
      </div>
      {!login && canLink ? (
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <Link2 aria-hidden="true" className="size-4 shrink-0" />
            {t('methods.linkHint', { provider })}
          </p>
          <FormAlert error={link.error} />
          <ProviderButtons only={[provider]} onProof={(proof) => link.mutate(proof)} disabled={link.isPending} className="max-w-sm" />
        </div>
      ) : null}
      {!login && !canLink ? <p className="text-sm text-ink-muted">{t('methods.notOffered', { provider })}</p> : null}
      <ConfirmDialog
        open={confirming}
        title={t('methods.unlinkTitle', { provider })}
        body={t('methods.unlinkBody', { provider })}
        confirmLabel={t('methods.unlink')}
        tone="danger"
        loading={unlink.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => unlink.mutate(provider, { onSettled: () => setConfirming(false) })}
      />
    </li>
  );
}

/** The ways into the account: the password, Google and Apple. The member links, unlinks and sets a password here. */
export function LoginMethodsSection() {
  const { t } = useTranslation(['auth', 'common']);
  const methods = useLoginMethods();
  const options = useExternalOptions();
  const enabled = new Set((options.data?.providers ?? []).filter((option) => option.enabled).map((option) => option.provider));

  return (
    <QueryState query={methods}>
      {(data) => (
        <div className="flex flex-col gap-6">
          <ul className="flex flex-col gap-4">
            <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4 sm:p-5">
              <p className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
                {t('common:fields.password')}
                <Badge tone={data.hasPassword ? 'green' : 'neutral'}>{t(data.hasPassword ? 'methods.passwordIsSet' : 'methods.passwordNotSet')}</Badge>
              </p>
            </li>
            {EXTERNAL_PROVIDERS.filter((provider) => enabled.has(provider) || data.logins.some((login) => login.provider === provider)).map((provider) => (
              <ProviderRow
                key={provider}
                provider={provider}
                login={data.logins.find((login) => login.provider === provider)}
                canLink={enabled.has(provider)}
              />
            ))}
          </ul>
          {!data.hasPassword && data.logins.length > 0 ? <SetPasswordForm methods={data} /> : null}
        </div>
      )}
    </QueryState>
  );
}
