import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { FormNotice } from '@/shared/components/admin/FormSection';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, Dialog, DialogBody, DialogFooter, TextAreaField, TextField } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS, ROLE_NAME_PATTERN } from '@/shared/utils/validation';

import { usePermissionLabels } from '../hooks/useAccessLabels';
import { useSaveRole } from '../hooks/useAdminUsers';
import { SUPER_ADMIN_ROLE } from '../types/user.types';
import type { Permission, Role } from '../types/user.types';

export interface RoleFormDialogProps {
  role: Role | null;
  permissions: Permission[];
  readOnly: boolean;
  onClose: () => void;
}

function groupPermissions(permissions: Permission[]): Array<{ group: string; items: Permission[] }> {
  const groups = new Map<string, Permission[]>();

  for (const permission of permissions) {
    groups.set(permission.group, [...(groups.get(permission.group) ?? []), permission]);
  }

  return [...groups.entries()].map(([group, items]) => ({ group, items }));
}

export function RoleFormDialog({ role, permissions, readOnly, onClose }: RoleFormDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const { permissionLabel, groupLabel } = usePermissionLabels();
  const save = useSaveRole();
  const isSuperAdmin = role?.name === SUPER_ADMIN_ROLE;
  const permissionsLocked = readOnly || isSuperAdmin;
  const [selected, setSelected] = useState<Set<string>>(() => new Set(role?.permissions ?? []));
  const groups = useMemo(() => groupPermissions(permissions), [permissions]);

  const schema = useMemo(
    () =>
      z.object({
        name: rules.requiredText(FIELD_LIMITS.short).regex(ROLE_NAME_PATTERN, t('common:validation.roleName')),
        description: rules.optionalText(FIELD_LIMITS.summary),
      }),
    [rules, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: role?.name ?? '', description: role?.description ?? '' } });

  const setMany = (codes: string[], checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      codes.forEach((code) => (checked ? next.add(code) : next.delete(code)));
      return next;
    });
  };

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: role?.id ?? null,
        details: { name: values.name, description: emptyToNull(values.description) },
        permissionCodes: isSuperAdmin ? null : [...selected],
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={role ? t('roles.edit') : t('roles.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-6">
          <fieldset disabled={readOnly} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <TextField
              label={t('roles.name')}
              dir="ltr"
              required
              maxLength={FIELD_LIMITS.short}
              readOnly={role?.isSystem}
              hint={role?.isSystem ? t('roles.systemNameHint') : t('roles.nameHint')}
              error={errors.name?.message}
              {...register('name')}
            />
            <TextAreaField label={t('common:fields.description')} rows={2} maxLength={FIELD_LIMITS.summary} error={errors.description?.message} {...register('description')} />
          </fieldset>

          {isSuperAdmin ? <FormNotice tone="info">{t('roles.superAdminNotice')}</FormNotice> : null}

          <div className="flex flex-col gap-4">
            <h3 className="text-lg font-bold text-primary">{t('roles.permissionsTitle')}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              {groups.map(({ group, items }) => {
                const codes = items.map((item) => item.code);
                const allChecked = codes.every((code) => selected.has(code));

                return (
                  <fieldset key={group} disabled={permissionsLocked} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line p-4">
                    <legend className="flex items-center gap-3 px-1 text-base font-bold text-primary">
                      {groupLabel(group)}
                      {permissionsLocked ? null : (
                        <button type="button" className="text-sm font-semibold text-gold-strong hover:underline" onClick={() => setMany(codes, !allChecked)}>
                          {allChecked ? t('roles.clearGroup') : t('roles.selectGroup')}
                        </button>
                      )}
                    </legend>
                    {items.map((permission) => (
                      <label key={permission.code} className="flex cursor-pointer items-start gap-3 text-base text-ink">
                        <input
                          type="checkbox"
                          className="mt-1.5 size-4 shrink-0 accent-primary"
                          checked={selected.has(permission.code)}
                          onChange={(event) => setMany([permission.code], event.target.checked)}
                        />
                        <span>{permissionLabel(permission)}</span>
                      </label>
                    ))}
                  </fieldset>
                );
              })}
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            {readOnly ? t('common:actions.close') : t('common:actions.cancel')}
          </Button>
          {readOnly ? null : (
            <Button type="submit" variant="primary" loading={save.isPending}>
              {t('common:actions.save')}
            </Button>
          )}
        </DialogFooter>
      </form>
    </Dialog>
  );
}
