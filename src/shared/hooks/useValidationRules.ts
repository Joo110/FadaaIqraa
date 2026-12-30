import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { createRules } from '@/shared/utils/validation';
import type { ValidationMessages, ValidationRules } from '@/shared/utils/validation';

export function useValidationMessages(): ValidationMessages {
  const { t } = useTranslation();

  return useMemo(
    () => ({
      required: t('validation.required'),
      email: t('validation.email'),
      url: t('validation.url'),
      link: t('validation.link'),
      slug: t('validation.slug'),
      password: t('validation.password'),
      number: t('validation.number'),
      maxLength: (max: number) => t('validation.maxLength', { max }),
      minValue: (min: number) => t('validation.minValue', { min }),
    }),
    [t],
  );
}

export function useValidationRules(): ValidationRules {
  const messages = useValidationMessages();
  return useMemo(() => createRules(messages), [messages]);
}
