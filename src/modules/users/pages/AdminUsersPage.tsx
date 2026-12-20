import { KeyRound, Pencil, Plus, ShieldCheck, Trash2, UserRoundCheck, UserRoundX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions, useSession } from '@/modules/authentication';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { RowActions } from '@/shared/components/admin/RowActions';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { CreateUserDialog, EditUserDialog, ResetPasswordDialog, UserRolesDialog } from '../components/UserDialogs';
import { useRoleLabel } from '../hooks/useAccessLabels';
import { useAdminUsers, useDeleteUser, useRoles, useUserActivation } from '../hooks/useAdminUsers';
import { SUPER_ADMIN_ROLE } from '../types/user.types';
import type { AdminUser } from '../types/user.types';

const FILTER_KEYS = ['q', 'role', 'active'] as const;

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; user: AdminUser }
  | { kind: 'roles'; user: AdminUser }
  | { kind: 'password'; user: AdminUser }
  | { kind: 'delete'; user: AdminUser }
  | null;

export function AdminUsersPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const session = useSession();
  const roleLabel = useRoleLabel();
  const canManage = permissions.has(PERMISSIONS.usersManage);
  const isSuperAdmin = session.user?.roles.includes(SUPER_ADMIN_ROLE) ?? false;
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);
  const roles = useRoles();
  const activation = useUserActivation();
  const remove = useDeleteUser();

  const users = useAdminUsers({
    search: filters.q || undefined,
    role: filters.role || undefined,
    isActive: filters.active === 'true' ? true : filters.active === 'false' ? false : undefined,
    page,
    pageSize: 20,
  });

  const canManageUser = (user: AdminUser) => canManage && (isSuperAdmin || !user.roles.some((role) => role.name === SUPER_ADMIN_ROLE));
  const isSelf = (user: AdminUser) => user.id === session.user?.id;
  const roleList = roles.data ?? [];
  const canAssignRoles = roleList.length > 0;

  const columns: Column<AdminUser>[] = [
    {
      key: 'name',
      header: t('common:fields.fullName'),
      primary: true,
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-bold text-primary">
            <bdi>{row.fullName}</bdi>
          </span>
          <span dir="ltr" className="text-sm font-normal text-ink-muted">
            {row.email}
          </span>
        </span>
      ),
    },
    {
      key: 'roles',
      header: t('common:fields.roles'),
      cell: (row) => (
        <span className="flex flex-wrap gap-1.5">
          {row.roles.map((role) => (
            <Badge key={role.id} tone={role.name === SUPER_ADMIN_ROLE ? 'gold' : 'neutral'}>
              {roleLabel(role.name)}
            </Badge>
          ))}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={row.isActive ? 'green' : 'red'}>{row.isActive ? t('common:fields.active') : t('common:fields.inactive')}</Badge>,
    },
    { key: 'lastLogin', header: t('users.lastLogin'), cell: (row) => (row.lastLoginAt ? format.dateTime(row.lastLoginAt) : t('users.neverLoggedIn')) },
    { key: 'createdAt', header: t('common:fields.createdAt'), cell: (row) => format.date(row.createdAt) },
  ];

  return (
    <AdminPage
      title={t('nav.users')}
      description={t('users.subtitle')}
      actions={
        canManage && canAssignRoles ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('users.add')}
          </Button>
        ) : null
      }
    >
      {canManage && !permissions.has(PERMISSIONS.rolesView) ? <FormNotice tone="info">{t('users.rolesPermissionNotice')}</FormNotice> : null}
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('users.searchLabel')} className="lg:max-w-sm" />
        {roleList.length > 0 ? (
          <FilterSelect
            label={t('common:fields.roles')}
            value={filters.role}
            onValueChange={(value) => setFilter('role', value)}
            allLabel={t('common:fields.all')}
            options={roleList.map((role) => ({ value: role.name, label: roleLabel(role.name) }))}
          />
        ) : null}
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.active}
          onValueChange={(value) => setFilter('active', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'true', label: t('common:fields.active') },
            { value: 'false', label: t('common:fields.inactive') },
          ]}
        />
      </AdminToolbar>

      {users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.users')}
            columns={columns}
            rows={users.data?.items}
            rowKey={(row) => row.id}
            loading={users.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('common:state.empty')}
            actions={
              canManage
                ? (row) => {
                    const manageable = canManageUser(row);

                    return (
                      <RowActions
                        actions={[
                          {
                            key: 'edit',
                            label: t('common:actions.edit'),
                            icon: <Pencil aria-hidden="true" className="size-5" />,
                            hidden: !manageable,
                            onClick: () => setDialog({ kind: 'edit', user: row }),
                          },
                          {
                            key: 'roles',
                            label: t('users.rolesTitle'),
                            icon: <ShieldCheck aria-hidden="true" className="size-5" />,
                            hidden: !manageable || !canAssignRoles,
                            onClick: () => setDialog({ kind: 'roles', user: row }),
                          },
                          {
                            key: 'password',
                            label: t('users.resetPassword'),
                            icon: <KeyRound aria-hidden="true" className="size-5" />,
                            hidden: !manageable,
                            onClick: () => setDialog({ kind: 'password', user: row }),
                          },
                          {
                            key: 'activation',
                            label: row.isActive ? t('common:actions.deactivate') : t('common:actions.activate'),
                            icon: row.isActive ? <UserRoundX aria-hidden="true" className="size-5" /> : <UserRoundCheck aria-hidden="true" className="size-5" />,
                            hidden: !manageable || isSelf(row),
                            disabled: activation.isPending,
                            onClick: () => activation.mutate({ id: row.id, isActive: !row.isActive }),
                          },
                          {
                            key: 'delete',
                            label: t('common:actions.delete'),
                            icon: <Trash2 aria-hidden="true" className="size-5" />,
                            tone: 'danger',
                            hidden: !manageable || isSelf(row),
                            onClick: () => setDialog({ kind: 'delete', user: row }),
                          },
                        ]}
                      />
                    );
                  }
                : undefined
            }
          />
          {users.data ? <Pagination page={users.data.page} totalPages={users.data.totalPages} totalCount={users.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}

      {dialog?.kind === 'create' ? <CreateUserDialog roles={roleList} allowSuperAdmin={isSuperAdmin} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'edit' ? <EditUserDialog key={dialog.user.id} user={dialog.user} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'roles' ? (
        <UserRolesDialog key={dialog.user.id} user={dialog.user} roles={roleList} allowSuperAdmin={isSuperAdmin} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'password' ? <ResetPasswordDialog key={dialog.user.id} user={dialog.user} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.user.fullName }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.user.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
