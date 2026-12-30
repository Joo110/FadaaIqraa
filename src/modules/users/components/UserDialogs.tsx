import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { PasswordField } from '@/modules/authentication/components/PasswordField';
import { ImageUploadField } from '@/modules/mediaLibrary';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, SelectField, TextField } from '@/shared/ui';
import type { SelectOption } from '@/shared/ui';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useRoleLabel } from '../hooks/useAccessLabels';
import { useAssignRoles, useCreateUser, useResetPassword, useUpdateUser } from '../hooks/useAdminUsers';
import { SUPER_ADMIN_ROLE } from '../types/user.types';
import type { AdminUser, Role } from '../types/user.types';

function useLanguageOptions(currentCode: string | null): SelectOption[] {
  const languages = useContentLanguages();
  const options = (languages.data ?? []).map((language) => ({ value: language.code, label: language.nativeName }));

  if (currentCode && !options.some((option) => option.value === currentCode)) {
    options.push({ value: currentCode, label: currentCode });
  }

  return options;
}

function RoleChecklist({
  roles,
  selected,
  onToggle,
  allowSuperAdmin,
  error,
}: {
  roles: Role[];
  selected: string[];
  onToggle: (roleId: string) => void;
  allowSuperAdmin: boolean;
  error?: string;
}) {
  const { t } = useTranslation(['admin', 'common']);
  const roleLabel = useRoleLabel();

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-ink">
        {t('common:fields.roles')}
        <span aria-hidden="true" className="ms-1 text-danger">
          *
        </span>
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {roles.map((role) => (
          <CheckboxField
            key={role.id}
            label={roleLabel(role.name)}
            description={role.description ?? undefined}
            checked={selected.includes(role.id)}
            disabled={role.name === SUPER_ADMIN_ROLE && !allowSuperAdmin}
            onChange={() => onToggle(role.id)}
          />
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function CreateUserDialog({ roles, allowSuperAdmin, onClose }: { roles: Role[]; allowSuperAdmin: boolean; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const create = useCreateUser();
  const languageOptions = useLanguageOptions(null);
  const defaultRole = roles.find((role) => role.name === 'Member');
  const [roleIds, setRoleIds] = useState<string[]>(defaultRole ? [defaultRole.id] : []);
  const [rolesTouched, setRolesTouched] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        fullName: rules.requiredText(FIELD_LIMITS.personName),
        email: rules.email(),
        password: rules.password(),
        phoneNumber: rules.optionalText(FIELD_LIMITS.phone),
        country: rules.optionalText(FIELD_LIMITS.short),
        preferredLanguageCode: rules.optionalId(),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '', phoneNumber: '', country: '', preferredLanguageCode: '' },
  });

  const rolesError = rolesTouched && roleIds.length === 0 ? t('common:validation.selectOne') : undefined;

  const onSubmit = handleSubmit((values) => {
    setRolesTouched(true);

    if (roleIds.length === 0) {
      return;
    }

    create.mutate(
      {
        email: values.email,
        fullName: values.fullName,
        password: values.password,
        phoneNumber: emptyToNull(values.phoneNumber),
        country: emptyToNull(values.country),
        preferredLanguageCode: emptyToNull(values.preferredLanguageCode),
        roleIds,
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={t('users.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('common:fields.fullName')} required maxLength={FIELD_LIMITS.personName} error={errors.fullName?.message} {...register('fullName')} />
            <TextField label={t('common:fields.email')} type="email" dir="ltr" required autoComplete="off" error={errors.email?.message} {...register('email')} />
            <PasswordField
              label={t('users.initialPassword')}
              required
              autoComplete="new-password"
              hint={t('auth:fields.passwordHint')}
              error={errors.password?.message}
              {...register('password')}
            />
            <SelectField
              label={t('common:fields.preferredLanguage')}
              placeholder={t('auth:fields.languageDefault')}
              options={languageOptions}
              error={errors.preferredLanguageCode?.message}
              {...register('preferredLanguageCode')}
            />
            <TextField label={t('common:fields.phone')} type="tel" dir="ltr" maxLength={FIELD_LIMITS.phone} error={errors.phoneNumber?.message} {...register('phoneNumber')} />
            <TextField label={t('common:fields.country')} maxLength={FIELD_LIMITS.short} error={errors.country?.message} {...register('country')} />
          </div>
          <RoleChecklist roles={roles} selected={roleIds} onToggle={(id) => setRoleIds((current) => toggle(current, id))} allowSuperAdmin={allowSuperAdmin} error={rolesError} />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={create.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={create.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

export function EditUserDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const update = useUpdateUser();
  const languageOptions = useLanguageOptions(user.preferredLanguageCode);

  const schema = useMemo(
    () =>
      z.object({
        fullName: rules.requiredText(FIELD_LIMITS.personName),
        phoneNumber: rules.optionalText(FIELD_LIMITS.phone),
        country: rules.optionalText(FIELD_LIMITS.short),
        avatarUrl: rules.optionalUrl(),
        preferredLanguageCode: rules.optionalId(),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: user.fullName,
      phoneNumber: user.phoneNumber ?? '',
      country: user.country ?? '',
      avatarUrl: user.avatarUrl ?? '',
      preferredLanguageCode: user.preferredLanguageCode ?? '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    update.mutate(
      {
        id: user.id,
        request: {
          fullName: values.fullName,
          phoneNumber: emptyToNull(values.phoneNumber),
          country: emptyToNull(values.country),
          avatarUrl: emptyToNull(values.avatarUrl),
          preferredLanguageCode: emptyToNull(values.preferredLanguageCode),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={t('users.edit')} description={user.email}>
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t('common:fields.fullName')}
            required
            maxLength={FIELD_LIMITS.personName}
            error={errors.fullName?.message}
            containerClassName="sm:col-span-2"
            {...register('fullName')}
          />
          <TextField label={t('common:fields.phone')} type="tel" dir="ltr" maxLength={FIELD_LIMITS.phone} error={errors.phoneNumber?.message} {...register('phoneNumber')} />
          <TextField label={t('common:fields.country')} maxLength={FIELD_LIMITS.short} error={errors.country?.message} {...register('country')} />
          <Controller
            control={control}
            name="avatarUrl"
            render={({ field }) => (
              <ImageUploadField
                label={t('common:fields.avatar')}
                kind="Avatar"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.avatarUrl?.message}
                className="sm:col-span-2"
              />
            )}
          />
          <SelectField
            label={t('common:fields.preferredLanguage')}
            placeholder={t('auth:fields.languageDefault')}
            options={languageOptions}
            error={errors.preferredLanguageCode?.message}
            {...register('preferredLanguageCode')}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={update.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

export function UserRolesDialog({ user, roles, allowSuperAdmin, onClose }: { user: AdminUser; roles: Role[]; allowSuperAdmin: boolean; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const assign = useAssignRoles();
  const [roleIds, setRoleIds] = useState<string[]>(user.roles.map((role) => role.id));

  return (
    <Dialog open onClose={onClose} title={t('users.rolesTitle')} description={user.fullName}>
      <DialogBody className="flex flex-col gap-4">
        <FormNotice tone="info">{t('users.rolesNotice')}</FormNotice>
        <RoleChecklist
          roles={roles}
          selected={roleIds}
          onToggle={(id) => setRoleIds((current) => toggle(current, id))}
          allowSuperAdmin={allowSuperAdmin}
          error={roleIds.length === 0 ? t('common:validation.selectOne') : undefined}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={assign.isPending}>
          {t('common:actions.cancel')}
        </Button>
        <Button variant="primary" loading={assign.isPending} disabled={roleIds.length === 0} onClick={() => assign.mutate({ id: user.id, roleIds }, { onSuccess: onClose })}>
          {t('common:actions.save')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function ResetPasswordDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'auth', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const resetPassword = useResetPassword(t('users.passwordReset'));

  const schema = useMemo(
    () =>
      z
        .object({
          newPassword: rules.password(),
          confirmPassword: rules.requiredRaw(FIELD_LIMITS.passwordMax),
        })
        .refine((values) => values.newPassword === values.confirmPassword, { path: ['confirmPassword'], message: t('common:validation.passwordMismatch') }),
    [rules, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { newPassword: '', confirmPassword: '' } });

  const onSubmit = handleSubmit((values) => {
    resetPassword.mutate({ id: user.id, newPassword: values.newPassword }, { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) });
  });

  return (
    <Dialog open onClose={onClose} title={t('users.resetPassword')} description={user.email} size="sm">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-4">
          <FormNotice tone="info">{t('users.resetNotice')}</FormNotice>
          <PasswordField
            label={t('auth:fields.newPassword')}
            required
            autoComplete="new-password"
            hint={t('auth:fields.passwordHint')}
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <PasswordField
            label={t('auth:fields.confirmPassword')}
            required
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={resetPassword.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={resetPassword.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
