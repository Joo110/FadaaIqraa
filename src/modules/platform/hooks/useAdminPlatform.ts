import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminPlatformService } from '../services/platformService';
import type { ContentLanguage, CreateLanguageRequest, Setting, SettingValueRequest, UpdateLanguageRequest } from '../types/platform.types';

import { platformKeys } from './usePlatform';

const SETTINGS_INVALIDATIONS = [platformKeys.adminSettings, platformKeys.settings, ['home']] as const;
const LANGUAGE_INVALIDATIONS = [platformKeys.adminLanguages, platformKeys.languages, platformKeys.settings, ['home']] as const;

export function useAdminSettings() {
  return useQuery({
    queryKey: platformKeys.adminSettings,
    queryFn: ({ signal }) => adminPlatformService.getSettings(signal),
  });
}

export function useUpdateSettings() {
  const { t } = useTranslation();

  return useApiMutation<Setting[], SettingValueRequest[]>({
    mutationFn: (settings) => adminPlatformService.updateSettings(settings),
    invalidate: SETTINGS_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useAdminLanguages() {
  return useQuery({
    queryKey: platformKeys.adminLanguages,
    queryFn: ({ signal }) => adminPlatformService.getLanguages(signal),
  });
}

export function useCreateLanguage() {
  const { t } = useTranslation();

  return useApiMutation<ContentLanguage, CreateLanguageRequest>({
    mutationFn: (request) => adminPlatformService.createLanguage(request),
    invalidate: LANGUAGE_INVALIDATIONS,
    successMessage: t('feedback.created'),
  });
}

export function useUpdateLanguage() {
  const { t } = useTranslation();

  return useApiMutation<ContentLanguage, { id: string; request: UpdateLanguageRequest }>({
    mutationFn: ({ id, request }) => adminPlatformService.updateLanguage(id, request),
    invalidate: LANGUAGE_INVALIDATIONS,
    successMessage: t('feedback.updated'),
  });
}

export function useLanguageStatus() {
  const { t } = useTranslation();

  return useApiMutation<ContentLanguage, { id: string; isActive: boolean }>({
    mutationFn: ({ id, isActive }) => adminPlatformService.setLanguageStatus(id, isActive),
    invalidate: LANGUAGE_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useDefaultLanguage() {
  const { t } = useTranslation();

  return useApiMutation<ContentLanguage, string>({
    mutationFn: (id) => adminPlatformService.setDefaultLanguage(id),
    invalidate: LANGUAGE_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}
