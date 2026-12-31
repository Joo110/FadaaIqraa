import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { useTheme } from '@/shared/theme/theme';
import { cn } from '@/shared/utils/cn';

import { useChallenge, useExternalOptions } from '../hooks/useExternalAuth';
import { appleFullName, appleLocaleFor, googleLocaleFor, isAppleCancellation, loadAppleSignIn, loadGoogleIdentity, readAppleResult } from '../services/providerSdk';
import type { ExternalProvider, ExternalProviderOption, ProviderProof } from '../types/auth.types';

type ButtonState = 'loading' | 'ready' | 'failed';

/** Google draws its button in a frame of a fixed width, between these two limits. */
const GOOGLE_MIN_WIDTH = 200;
const GOOGLE_MAX_WIDTH = 400;
const BUTTON_HEIGHT = 44;

interface ProviderButtonProps {
  option: ExternalProviderOption;
  disabled: boolean;
  onProof: (proof: ProviderProof) => void;
  onProblem: (problem: ProviderProblem) => void;
}

export type ProviderProblem = 'unavailable' | 'popupBlocked' | 'failed';

function Placeholder({ state, name }: { state: ButtonState; name: string }) {
  const { t } = useTranslation('auth');

  if (state === 'ready') {
    return null;
  }

  return state === 'loading' ? (
    <span aria-hidden="true" className="skeleton block h-11 w-full rounded-full" />
  ) : (
    <p role="status" className="rounded-xl border border-line bg-mist/60 px-4 py-2.5 text-sm text-ink-muted">
      {t('social.unavailable', { provider: name })}
    </p>
  );
}

function GoogleButton({ option, disabled, onProof, onProblem }: ProviderButtonProps) {
  const { code } = useCurrentLanguage();
  const { theme } = useTheme();
  const { nonce, renew } = useChallenge(true);
  const holder = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<ButtonState>('loading');
  const latest = useRef({ nonce, onProof, onProblem, renew });

  latest.current = { nonce, onProof, onProblem, renew };

  useEffect(() => {
    const element = holder.current;

    if (!element || !nonce || !option.clientId) {
      return undefined;
    }

    let cancelled = false;

    loadGoogleIdentity()
      .then((google) => {
        if (cancelled) {
          return;
        }

        // Every call replaces the configuration, which is how the button gets the newest challenge.
        google.initialize({
          client_id: option.clientId ?? '',
          nonce,
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (response) => {
            const current = latest.current;

            if (response.credential && current.nonce) {
              current.onProof({ provider: 'Google', identityToken: response.credential, nonce: current.nonce });
            } else {
              current.onProblem('failed');
            }

            current.renew();
          },
        });

        element.replaceChildren();
        google.renderButton(element, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'left',
          width: Math.round(Math.min(GOOGLE_MAX_WIDTH, Math.max(GOOGLE_MIN_WIDTH, element.clientWidth))),
          locale: googleLocaleFor(code),
        });
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setState('failed');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [nonce, option.clientId, code, theme]);

  return (
    <div data-provider="Google" className="flex flex-col">
      <Placeholder state={state} name="Google" />
      <div
        ref={holder}
        className={cn('flex justify-center', state !== 'ready' && 'hidden', disabled && 'pointer-events-none opacity-60')}
        style={{ minHeight: BUTTON_HEIGHT, colorScheme: 'light' }}
      />
    </div>
  );
}

function AppleButton({ option, disabled, onProof, onProblem }: ProviderButtonProps) {
  const { code } = useCurrentLanguage();
  const { theme } = useTheme();
  const { nonce, renew } = useChallenge(true);
  const [state, setState] = useState<ButtonState>('loading');
  const stateValue = useId();
  const latest = useRef({ nonce, onProof, onProblem, renew });

  latest.current = { nonce, onProof, onProblem, renew };

  useEffect(() => {
    if (!nonce || !option.clientId) {
      return undefined;
    }

    let cancelled = false;

    loadAppleSignIn(code)
      .then((apple) => {
        if (cancelled) {
          return;
        }

        apple.init({
          clientId: option.clientId ?? '',
          scope: 'name email',
          // Apple hands the answer to the window that asked, which must be on the address registered with Apple.
          redirectURI: option.redirectUri ?? window.location.origin,
          state: stateValue,
          nonce,
          usePopup: true,
        });
        apple.renderButton?.();
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setState('failed');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [nonce, option.clientId, option.redirectUri, code, theme, stateValue]);

  useEffect(() => {
    const succeeded = (event: Event) => {
      const current = latest.current;
      const result = readAppleResult((event as CustomEvent<unknown>).detail);
      const token = result.authorization?.id_token;

      if (token && current.nonce && result.authorization?.state === stateValue) {
        current.onProof({ provider: 'Apple', identityToken: token, nonce: current.nonce, fullName: appleFullName(result) });
      } else {
        current.onProblem('failed');
      }

      current.renew();
    };

    const failed = (event: Event) => {
      const current = latest.current;
      const error = (event as CustomEvent<{ error?: unknown } | undefined>).detail?.error;

      if (error === 'popup_blocked_by_browser') {
        current.onProblem('popupBlocked');
      } else if (!isAppleCancellation(error)) {
        current.onProblem('failed');
      }

      current.renew();
    };

    document.addEventListener('AppleIDSignInOnSuccess', succeeded);
    document.addEventListener('AppleIDSignInOnFailure', failed);

    return () => {
      document.removeEventListener('AppleIDSignInOnSuccess', succeeded);
      document.removeEventListener('AppleIDSignInOnFailure', failed);
    };
  }, [stateValue]);

  return (
    <div data-provider="Apple" className="flex flex-col">
      <Placeholder state={state} name="Apple" />
      {/* Apple's script looks for this id and draws its own button inside; React leaves the inside alone. */}
      <div
        id="appleid-signin"
        data-color={theme === 'dark' ? 'white' : 'black'}
        data-border="true"
        data-type="continue"
        data-mode="center-align"
        data-border-radius="50"
        data-width="100%"
        data-height={String(BUTTON_HEIGHT)}
        data-locale={appleLocaleFor(code)}
        className={cn('mx-auto w-full max-w-[400px] cursor-pointer', state !== 'ready' && 'hidden', disabled && 'pointer-events-none opacity-60')}
        style={{ height: BUTTON_HEIGHT }}
      />
    </div>
  );
}

export interface ProviderButtonsProps {
  /** Only these providers are offered; all enabled ones when left out. */
  only?: readonly ExternalProvider[];
  disabled?: boolean;
  onProof: (proof: ProviderProof) => void;
  className?: string;
}

/** The official buttons of the providers the server is set up for. Shows nothing at all when it is set up for none. */
export function ProviderButtons({ only, disabled = false, onProof, className }: ProviderButtonsProps) {
  const { t } = useTranslation('auth');
  const options = useExternalOptions();
  const [problem, setProblem] = useState<ProviderProblem | null>(null);
  const offered = (options.data?.providers ?? []).filter((option) => option.enabled && option.clientId && (!only || only.includes(option.provider)));

  if (offered.length === 0) {
    return null;
  }

  const forward = (proof: ProviderProof) => {
    setProblem(null);
    onProof(proof);
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {offered.map((option) =>
        option.provider === 'Google' ? (
          <GoogleButton key="Google" option={option} disabled={disabled} onProof={forward} onProblem={setProblem} />
        ) : (
          <AppleButton key="Apple" option={option} disabled={disabled} onProof={forward} onProblem={setProblem} />
        ),
      )}
      {problem ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {t(`social.${problem}`)}
        </p>
      ) : null}
    </div>
  );
}

/** True when at least one provider can be offered, so a page can decide whether to draw a divider. */
export function useHasProviders(only?: readonly ExternalProvider[]): boolean {
  const options = useExternalOptions();

  return (options.data?.providers ?? []).some((option) => option.enabled && option.clientId && (!only || only.includes(option.provider)));
}
