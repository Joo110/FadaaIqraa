/**
 * The official scripts of Google and Apple. They are loaded only when the server says the provider is set up, and
 * only on the pages that show their buttons, so a visitor who never signs in this way never contacts either.
 */

export interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

export interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  nonce: string;
  ux_mode: 'popup';
  auto_select: boolean;
  cancel_on_tap_outside: boolean;
}

export interface GoogleButtonConfiguration {
  type: 'standard';
  theme: 'outline' | 'filled_black';
  size: 'large';
  text: 'continue_with';
  shape: 'pill';
  logo_alignment: 'left';
  width: number;
  locale: string;
}

export interface GoogleIdentityApi {
  initialize: (configuration: GoogleIdConfiguration) => void;
  renderButton: (parent: HTMLElement, configuration: GoogleButtonConfiguration) => void;
  cancel: () => void;
}

export interface AppleClientConfiguration {
  clientId: string;
  scope: string;
  redirectURI: string;
  state: string;
  nonce: string;
  usePopup: boolean;
}

export interface AppleAuthApi {
  init: (configuration: AppleClientConfiguration) => void;
  renderButton?: () => void;
}

export interface AppleSignInResult {
  authorization?: { id_token?: string; state?: string; code?: string };
  user?: { email?: string; name?: { firstName?: string; lastName?: string } };
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentityApi } };
    AppleID?: { auth?: AppleAuthApi };
  }
}

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
const APPLE_SCRIPT = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/{locale}/appleid.auth.js';
const APPLE_DEFAULT_LOCALE = 'en_US';

/** The locales Apple publishes its script in, by interface language. Any other language gets the English button. */
const APPLE_LOCALES: Record<string, string> = {
  ar: 'ar_SA',
  de: 'de_DE',
  en: 'en_US',
  es: 'es_ES',
  fr: 'fr_FR',
  id: 'id_ID',
  it: 'it_IT',
  ja: 'ja_JP',
  ko: 'ko_KR',
  ms: 'ms_MY',
  nl: 'nl_NL',
  pt: 'pt_BR',
  ru: 'ru_RU',
  tr: 'tr_TR',
  'zh-CN': 'zh_CN',
  'zh-TW': 'zh_TW',
};

export function appleLocaleFor(languageCode: string): string {
  return APPLE_LOCALES[languageCode] ?? APPLE_DEFAULT_LOCALE;
}

/** Google names its languages with an underscore (`zh_CN`); everything else is the plain language code. */
export function googleLocaleFor(languageCode: string): string {
  return languageCode.replace('-', '_');
}

const pending = new Map<string, Promise<void>>();

function loadScript(source: string): Promise<void> {
  const known = pending.get(source);

  if (known) {
    return known;
  }

  const loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');

    script.src = source;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      // A failed attempt is forgotten, so the next visit to the page tries again.
      pending.delete(source);
      script.remove();
      reject(new Error(`The script ${source} could not be loaded.`));
    };

    document.head.appendChild(script);
  });

  pending.set(source, loading);

  return loading;
}

export async function loadGoogleIdentity(): Promise<GoogleIdentityApi> {
  if (!window.google?.accounts?.id) {
    await loadScript(GOOGLE_SCRIPT);
  }

  const api = window.google?.accounts?.id;

  if (!api) {
    throw new Error('Google Identity Services did not start.');
  }

  return api;
}

export async function loadAppleSignIn(languageCode: string): Promise<AppleAuthApi> {
  if (!window.AppleID?.auth) {
    const locale = appleLocaleFor(languageCode);

    try {
      await loadScript(APPLE_SCRIPT.replace('{locale}', locale));
    } catch (error) {
      if (locale === APPLE_DEFAULT_LOCALE) {
        throw error;
      }

      await loadScript(APPLE_SCRIPT.replace('{locale}', APPLE_DEFAULT_LOCALE));
    }
  }

  const api = window.AppleID?.auth;

  if (!api) {
    throw new Error('Sign in with Apple did not start.');
  }

  return api;
}

/** Reads the answer of Apple, whichever of the two documented shapes the event carries. */
export function readAppleResult(detail: unknown): AppleSignInResult {
  if (typeof detail !== 'object' || detail === null) {
    return {};
  }

  const inner = (detail as { data?: unknown }).data;

  return (typeof inner === 'object' && inner !== null ? inner : detail) as AppleSignInResult;
}

export function appleFullName(result: AppleSignInResult): string | null {
  const name = [result.user?.name?.firstName, result.user?.name?.lastName].filter(Boolean).join(' ').trim();

  return name || null;
}

/** The errors of Apple that only mean the person closed the window or changed their mind. */
export function isAppleCancellation(error: unknown): boolean {
  return error === 'popup_closed_by_user' || error === 'user_cancelled_authorize' || error === 'user_trigger_new_signin_flow';
}
