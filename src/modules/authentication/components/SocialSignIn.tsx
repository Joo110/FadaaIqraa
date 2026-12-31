import { useTranslation } from 'react-i18next';

import { findLanguage } from '@/i18n/languages';
import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';

import { useExternalSignIn } from '../hooks/useExternalAuth';
import type { ProviderProof } from '../types/auth.types';
import { FormAlert } from './FormAlert';
import { ProviderButtons, useHasProviders } from './ProviderButtons';

/** "Continue with Google" and "Continue with Apple" under the form of the sign-in and the registration page. */
export function SocialSignIn() {
  const { t, i18n } = useTranslation('auth');
  const settings = usePublicSettings();
  const signIn = useExternalSignIn();
  const available = useHasProviders();

  if (!available) {
    return null;
  }

  const onProof = (proof: ProviderProof) => {
    const uiCode = findLanguage(i18n.language).backendCode;
    const supported = settings.data?.supportedLanguages.some((language) => language.code === uiCode) ?? false;

    signIn.mutate({ ...proof, fullName: proof.fullName ?? null, preferredLanguageCode: supported ? uiCode : null });
  };

  return (
    <section aria-label={t('social.title')} className="flex flex-col gap-4">
      <div className="flex items-center gap-3 text-sm font-semibold text-ink-muted">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        {t('social.divider')}
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>
      <FormAlert error={signIn.error} />
      <ProviderButtons onProof={onProof} disabled={signIn.isPending} />
      <p className="text-sm text-ink-muted">{t('social.notice')}</p>
    </section>
  );
}
