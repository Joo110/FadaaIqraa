import { matchQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { QueryKey, UseMutationResult } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/shared/api';
import type { ApiError } from '@/shared/api';
import { useToast } from '@/shared/ui/Toast';

export interface ApiMutationOptions<TData, TVariables> {
  mutationFn: (variables: TVariables) => Promise<TData>;
  invalidate?: readonly QueryKey[];
  /**
   * The queries of a record this mutation deleted. They are left out of the refresh: a page that still shows the
   * record while the interface moves away from it would otherwise ask the API for it again and get a 404.
   */
  deleted?: (variables: TVariables) => readonly QueryKey[];
  successMessage?: string;
  onSuccess?: (data: TData, variables: TVariables) => void;
  notifyError?: boolean;
}

export function useApiMutation<TData = void, TVariables = void>(
  options: ApiMutationOptions<TData, TVariables>,
): UseMutationResult<TData, ApiError, TVariables> {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation<TData, ApiError, TVariables>({
    mutationFn: async (variables) => {
      try {
        return await options.mutationFn(variables);
      } catch (error) {
        throw toApiError(error);
      }
    },
    onSuccess: (data, variables) => {
      const deleted = options.deleted?.(variables) ?? [];

      options.invalidate?.forEach((queryKey) => {
        void queryClient.invalidateQueries({
          queryKey,
          predicate: (query) => !deleted.some((deletedKey) => matchQuery({ queryKey: deletedKey }, query)),
        });
      });

      if (options.successMessage) {
        toast.success(options.successMessage);
      }

      options.onSuccess?.(data, variables);
    },
    onError: (error) => {
      if (options.notifyError !== false) {
        toast.apiError(error);
      }
    },
  });
}

type FieldErrorKind =
  | 'serverCurrentPassword'
  | 'serverReference'
  | 'serverRejected'
  | 'serverLanguage'
  | 'serverDuplicateLanguage'
  | 'serverSourceLanguage'
  | 'serverEmptyTranslation'
  | 'serverTooLong'
  | 'serverTooMany'
  | 'serverDuplicate'
  | 'serverTaken'
  | 'serverFixed'
  | 'countryCode'
  | 'required'
  | 'url'
  | 'link'
  | 'slug'
  | 'email'
  | 'number'
  | 'password'
  | 'passwordSame'
  | 'endBeforeStart'
  | 'roleName'
  | 'languageCode'
  | 'selectOne'
  | 'streamUrl'
  | 'mediaRequired';

/**
 * The codes the API attaches to field errors, and the interface message for each. The API also sends a sentence, but
 * only in the languages it has messages for; the code lets the interface answer in any of its own languages.
 */
const FIELD_ERROR_CODES: Readonly<Record<string, FieldErrorKind>> = {
  current_password_incorrect: 'serverCurrentPassword',
  reference_not_found: 'serverReference',
  reference_not_allowed: 'serverReference',
  language_not_supported: 'serverLanguage',
  unknown_language: 'serverLanguage',
  translation_language_required: 'serverLanguage',
  translation_language_invalid: 'serverLanguage',
  translation_language_unknown: 'serverLanguage',
  translation_language_duplicate: 'serverDuplicateLanguage',
  translation_source_language: 'serverSourceLanguage',
  translation_empty: 'serverEmptyTranslation',
  translation_primary_required: 'required',
  translation_too_long: 'serverTooLong',
  translation_too_many: 'serverTooMany',
  too_many_materials: 'serverTooMany',
  duplicate_items: 'serverDuplicate',
  not_empty: 'required',
  not_null: 'required',
  role_required: 'selectOne',
  max_length: 'serverTooLong',
  maximum_length: 'serverTooLong',
  length: 'serverTooLong',
  url_invalid: 'url',
  link_invalid: 'link',
  slug_invalid: 'slug',
  email: 'email',
  password_uppercase: 'password',
  password_lowercase: 'password',
  password_digit: 'password',
  password_special: 'password',
  minimum_length: 'serverRejected',
  password_same: 'passwordSame',
  end_before_start: 'endBeforeStart',
  role_name_invalid: 'roleName',
  language_tag_invalid: 'languageCode',
  stream_url_unsupported: 'streamUrl',
  media_required: 'mediaRequired',
  country_unknown: 'serverReference',
  country_code_invalid: 'countryCode',
  country_code_taken: 'serverTaken',
  country_code_fixed: 'serverFixed',
  person_unknown: 'serverReference',
  people_too_many: 'serverTooMany',
  languages_invalid: 'serverLanguage',
  submission_type_not_allowed: 'serverReference',
  note_required: 'required',
  link_not_internal: 'link',
  page_unknown: 'serverReference',
  category_unknown: 'serverReference',
  languages_too_many: 'serverTooMany',
  interests_too_many: 'serverTooMany',
};

/**
 * Which interface message describes a field error of the API. The code decides; the wording of the message is only
 * read for an API that does not send codes.
 */
export function classifyFieldError(serverMessage: string, code?: string | null): FieldErrorKind {
  const known = code ? FIELD_ERROR_CODES[code] : undefined;

  if (known) {
    return known;
  }

  if (/current password is incorrect/i.test(serverMessage)) {
    return 'serverCurrentPassword';
  }

  if (/does not exist|not supported|different station|inactive|unknown/i.test(serverMessage)) {
    return 'serverReference';
  }

  return 'serverRejected';
}

export function applyServerErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  describe: (serverMessage: string, code: string | null) => string,
): boolean {
  const apiError = toApiError(error);
  let applied = false;

  for (const [field, messages] of Object.entries(apiError.fieldErrors)) {
    const message = messages[0];

    if (message) {
      const path = field.replace(/\[(\d+)\]/g, '.$1') as Path<TFieldValues>;
      setError(path, { type: 'server', message: describe(message, apiError.fieldErrorCodes[field]?.[0] ?? null) });
      applied = true;
    }
  }

  return applied;
}

export type ServerFieldErrorApplier = <TFieldValues extends FieldValues>(error: unknown, setError: UseFormSetError<TFieldValues>) => boolean;

export function useServerFieldErrors(): ServerFieldErrorApplier {
  const { t } = useTranslation();

  return useCallback<ServerFieldErrorApplier>(
    (error, setError) => applyServerErrors(error, setError, (serverMessage, code) => t(`validation.${classifyFieldError(serverMessage, code)}`)),
    [t],
  );
}
