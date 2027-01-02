import type { i18n as I18nInstance } from 'i18next';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/shared/api';

const KNOWN_CODES = [
  'network_error',
  'timeout',
  'validation_error',
  'invalid_request',
  'unauthorized',
  'authentication_required',
  'invalid_refresh_token',
  'forbidden',
  'not_found',
  'conflict',
  'concurrency_conflict',
  'business_rule_violation',
  'too_many_requests',
  'server_error',
  'invalid_credentials',
  'account_inactive',
  'account_locked',
  'email_taken',
  'slug_taken',
  'category_in_use',
  'station_number_taken',
  'station_has_content',
  'station_has_subchannels',
  'media_in_use',
  'media_file_in_use',
  'podcast_category_in_use',
  'live_in_progress',
  'live_ended',
  'live_on_air',
  'live_has_recording',
  'live_already_episode',
  'recording_in_use',
  'academy_number_taken',
  'academy_has_courses',
  'course_has_enrollments',
  'already_enrolled',
  'enrollment_required',
  'role_name_taken',
  'role_in_use',
  'language_code_taken',
  'question_not_answered',
  'favorites_limit_reached',
  'following_limit_reached',
  'watch_later_limit_reached',
  'too_many_rows',
  'external_email_missing',
  'external_email_unverified',
  'account_link_required',
  'external_login_in_use',
  'external_provider_already_linked',
  'last_login_method',
  'password_already_set',
  'password_not_set',
  'external_login_mismatch',
  'external_provider_disabled',
  'external_challenge_invalid',
  'external_token_invalid',
  'external_provider_unavailable',
  'chat_closed',
  'chat_restricted',
  'chat_rate_limited',
  'chat_duplicate',
  'chat_cannot_restrict_self',
  'chat_cannot_restrict_moderator',
  'assistant_disabled',
  'assistant_sign_in_required',
  'assistant_daily_limit',
  'knowledge_duplicate',
  'already_representative',
  'application_open',
  'not_representative',
  'representative_suspended',
  'country_not_assigned',
  'submission_locked',
  'submission_not_in_review',
  'country_in_use',
  'representative_role_missing',
  'playlist_limit_reached',
  'playlist_full',
  'playlist_name_taken',
  'broadcast_not_upcoming',
  'reminder_limit_reached',
  'approval_required',
] as const;

type KnownCode = (typeof KNOWN_CODES)[number];

const GENERIC_CODES: readonly string[] = ['conflict', 'business_rule_violation'];
const CODE_PATTERN = /^[a-z][a-z_]*$/;

function isKnownCode(code: string): code is KnownCode {
  return (KNOWN_CODES as readonly string[]).includes(code);
}

function codeForStatus(status: number): KnownCode {
  if (status === 0) return 'network_error';
  if (status === 400) return 'invalid_request';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 422) return 'business_rule_violation';
  if (status === 429) return 'too_many_requests';
  return 'server_error';
}

export interface ErrorDescription {
  code: string;
  status: number;
  message: string;
  detail: string | null;
  reference: string | null;
}

/**
 * The text of a refusal only the dashboard can meet (an upload, the studio, a series). These texts are kept with the
 * dashboard's own, which visitors of the site never download; `null` when there is none or they are not loaded.
 */
function dashboardText(i18n: I18nInstance, code: string): string | null {
  const key = `admin:errorCodes.${code}`;

  return CODE_PATTERN.test(code) && i18n.hasLoadedNamespace('admin') && i18n.exists(key) ? i18n.t(key as 'admin:nav.dashboard') : null;
}

export function useErrorMessage(): (error: unknown) => ErrorDescription {
  const { t, i18n } = useTranslation();

  return useCallback(
    (error: unknown) => {
      const apiError = toApiError(error);
      const own = isKnownCode(apiError.code) ? null : dashboardText(i18n, apiError.code);

      if (own !== null) {
        return { code: apiError.code, status: apiError.status, message: own, detail: null, reference: null };
      }

      const code = isKnownCode(apiError.code) ? apiError.code : codeForStatus(apiError.status);
      const showsServerDetail = GENERIC_CODES.includes(code) && Boolean(apiError.serverMessage);

      return {
        code,
        status: apiError.status,
        message: t(`errors.${code}`),
        detail: showsServerDetail ? apiError.serverMessage : null,
        reference: apiError.status >= 500 ? apiError.traceId : null,
      };
    },
    [t, i18n],
  );
}
