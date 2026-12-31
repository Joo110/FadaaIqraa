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
] as const;

type KnownCode = (typeof KNOWN_CODES)[number];

const GENERIC_CODES: readonly string[] = ['conflict', 'business_rule_violation'];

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

export function useErrorMessage(): (error: unknown) => ErrorDescription {
  const { t } = useTranslation();

  return useCallback(
    (error: unknown) => {
      const apiError = toApiError(error);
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
    [t],
  );
}
