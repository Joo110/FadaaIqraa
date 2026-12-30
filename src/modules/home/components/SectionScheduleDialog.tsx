import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { Button, Dialog, DialogBody, DialogFooter } from '@/shared/ui';
import { fromDateInputValue, toDateInputValue } from '@/shared/utils/format';

import type { AdminHomeSection } from '../types/home.types';

import { endsAfterStart, ScheduleFields } from './ScheduleFields';

export interface SectionScheduleDialogProps {
  section: AdminHomeSection;
  name: string;
  saving: boolean;
  onClose: () => void;
  onSave: (startsAt: string | null, endsAt: string | null) => void;
}

export function SectionScheduleDialog({ section, name, saving, onClose, onSave }: SectionScheduleDialogProps) {
  const { t } = useTranslation(['admin', 'common']);

  const schema = useMemo(
    () =>
      z
        .object({ startsAt: z.string(), endsAt: z.string() })
        .refine((values) => endsAfterStart(values.startsAt, values.endsAt), { path: ['endsAt'], message: t('common:validation.endBeforeStart') }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { startsAt: toDateInputValue(section.startsAt), endsAt: toDateInputValue(section.endsAt) },
  });

  const onSubmit = handleSubmit((values) => onSave(fromDateInputValue(values.startsAt), fromDateInputValue(values.endsAt)));

  return (
    <Dialog open onClose={onClose} title={t('home.schedule.title')} description={name} size="sm">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4">
          <ScheduleFields startsAt={register('startsAt')} endsAt={register('endsAt')} errors={errors} />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
