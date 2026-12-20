import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, TextField } from '@/shared/ui';
import { FIELD_LIMITS, LANGUAGE_CODE_PATTERN } from '@/shared/utils/validation';

import { useCreateLanguage, useUpdateLanguage } from '../hooks/useAdminPlatform';
import type { ContentLanguage } from '../types/platform.types';

export interface LanguageFormDialogProps {
  language: ContentLanguage | null;
  nextDisplayOrder: number;
  onClose: () => void;
}

export function LanguageFormDialog({ language, nextDisplayOrder, onClose }: LanguageFormDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const create = useCreateLanguage();
  const update = useUpdateLanguage();
  const pending = create.isPending || update.isPending;

  const schema = useMemo(
    () =>
      z.object({
        code: rules.requiredText(FIELD_LIMITS.languageCode).regex(LANGUAGE_CODE_PATTERN, t('common:validation.languageCode')),
        name: rules.requiredText(FIELD_LIMITS.short),
        nativeName: rules.requiredText(FIELD_LIMITS.short),
        isRightToLeft: z.boolean(),
        isActive: z.boolean(),
        displayOrder: rules.nonNegativeInt(),
      }),
    [rules, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: language?.code ?? '',
      name: language?.name ?? '',
      nativeName: language?.nativeName ?? '',
      isRightToLeft: language?.isRightToLeft ?? false,
      isActive: language?.isActive ?? true,
      displayOrder: language?.displayOrder ?? nextDisplayOrder,
    },
  });

  const onSubmit = handleSubmit((values) => {
    const handlers = { onSuccess: onClose, onError: (error: unknown) => applyFieldErrors(error, setError) };

    if (language) {
      update.mutate(
        { id: language.id, request: { name: values.name, nativeName: values.nativeName, isRightToLeft: values.isRightToLeft, displayOrder: values.displayOrder } },
        handlers,
      );
      return;
    }

    create.mutate(values, handlers);
  });

  return (
    <Dialog open onClose={onClose} title={language ? t('languages.edit') : t('languages.add')}>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t('languages.code')}
            dir="ltr"
            required
            readOnly={Boolean(language)}
            maxLength={FIELD_LIMITS.languageCode}
            hint={language ? t('languages.codeLocked') : t('languages.codeHint')}
            error={errors.code?.message}
            {...register('code')}
          />
          <TextField
            label={t('common:fields.displayOrder')}
            type="number"
            inputMode="numeric"
            min={0}
            required
            error={errors.displayOrder?.message}
            {...register('displayOrder', { valueAsNumber: true })}
          />
          <TextField label={t('languages.name')} dir="ltr" required maxLength={FIELD_LIMITS.short} error={errors.name?.message} {...register('name')} />
          <TextField label={t('languages.nativeName')} dir="auto" required maxLength={FIELD_LIMITS.short} error={errors.nativeName?.message} {...register('nativeName')} />
          <CheckboxField label={t('languages.rtl')} {...register('isRightToLeft')} />
          {language ? null : <CheckboxField label={t('common:fields.active')} {...register('isActive')} />}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
