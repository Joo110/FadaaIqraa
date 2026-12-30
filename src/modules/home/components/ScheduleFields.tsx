import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { TextField } from '@/shared/ui';

export interface ScheduleFieldsProps {
  startsAt: UseFormRegisterReturn;
  endsAt: UseFormRegisterReturn;
  errors: { startsAt?: FieldError; endsAt?: FieldError };
}

/** When something starts and stops being shown, in the time of the person's own device. Both are optional. */
export function ScheduleFields({ startsAt, endsAt, errors }: ScheduleFieldsProps) {
  const { t } = useTranslation('admin');

  return (
    <>
      <TextField label={t('home.schedule.startsAt')} type="datetime-local" error={errors.startsAt?.message} {...startsAt} />
      <TextField label={t('home.schedule.endsAt')} type="datetime-local" hint={t('home.schedule.hint')} error={errors.endsAt?.message} {...endsAt} />
    </>
  );
}

/** A start and an end that an administrator typed: the end, when both are given, has to come after the start. */
export function endsAfterStart(startsAt: string, endsAt: string): boolean {
  return !startsAt || !endsAt || new Date(endsAt).getTime() > new Date(startsAt).getTime();
}
