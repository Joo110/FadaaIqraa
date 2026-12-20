import { Pencil, Plus, ScanEye, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { RoleFormDialog } from '../components/RoleFormDialog';
import { useRoleLabel } from '../hooks/useAccessLabels';
import { useDeleteRole, usePermissionCatalog, useRoles } from '../hooks/useAdminUsers';
import type { Role } from '../types/user.types';

type DialogState = { kind: 'create' } | { kind: 'edit'; role: Role } | { kind: 'delete'; role: Role } | null;

export function AdminRolesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const roleLabel = useRoleLabel();
  const canManage = permissions.has(PERMISSIONS.rolesManage);
  const [dialog, setDialog] = useState<DialogState>(null);
  const roles = useRoles();
  const catalog = usePermissionCatalog();
  const remove = useDeleteRole();

  const columns: Column<Role>[] = [
    {
      key: 'name',
      header: t('roles.name'),
      primary: true,
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-bold text-primary">{roleLabel(row.name)}</span>
          <span dir="ltr" className="text-sm font-normal text-ink-muted">
            {row.name}
          </span>
        </span>
      ),
    },
    { key: 'description', header: t('common:fields.description'), cell: (row) => <span dir="auto">{row.description ?? t('common:state.notProvided')}</span> },
    {
      key: 'kind',
      header: t('common:fields.type'),
      cell: (row) => <Badge tone={row.isSystem ? 'gold' : 'neutral'}>{row.isSystem ? t('roles.system') : t('roles.custom')}</Badge>,
    },
    { key: 'users', header: t('roles.userCount'), cell: (row) => format.number(row.userCount) },
    { key: 'permissions', header: t('roles.permissionCount'), cell: (row) => format.number(row.permissions.length) },
  ];

  return (
    <AdminPage
      title={t('nav.roles')}
      description={t('roles.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} disabled={!catalog.data} onClick={() => setDialog({ kind: 'create' })}>
            {t('roles.add')}
          </Button>
        ) : null
      }
    >
      {roles.isError ? (
        <ErrorState error={roles.error} onRetry={() => void roles.refetch()} />
      ) : (
        <DataTable
          caption={t('nav.roles')}
          columns={columns}
          rows={roles.data}
          rowKey={(row) => row.id}
          loading={roles.isPending}
          actions={(row) => (
            <RowActions
              actions={[
                {
                  key: 'open',
                  label: canManage ? t('common:actions.edit') : t('common:actions.view'),
                  icon: canManage ? <Pencil aria-hidden="true" className="size-5" /> : <ScanEye aria-hidden="true" className="size-5" />,
                  disabled: !catalog.data,
                  onClick: () => setDialog({ kind: 'edit', role: row }),
                },
                {
                  key: 'delete',
                  label: t('common:actions.delete'),
                  icon: <Trash2 aria-hidden="true" className="size-5" />,
                  tone: 'danger',
                  hidden: !canManage || row.isSystem,
                  onClick: () => setDialog({ kind: 'delete', role: row }),
                },
              ]}
            />
          )}
        />
      )}

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && catalog.data ? (
        <RoleFormDialog
          key={dialog.kind === 'edit' ? dialog.role.id : 'new'}
          role={dialog.kind === 'edit' ? dialog.role : null}
          permissions={catalog.data}
          readOnly={!canManage}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.role.name }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.role.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
