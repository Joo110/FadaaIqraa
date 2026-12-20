import { BookOpenText, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { AcademyFormDialog } from '../components/AcademyFormDialog';
import { useAcademyVisibility, useAdminAcademies, useDeleteAcademy } from '../hooks/useAdminAcademies';
import type { AdminAcademy } from '../types/academy.types';

type DialogState = { kind: 'create' } | { kind: 'edit'; academy: AdminAcademy } | { kind: 'delete'; academy: AdminAcademy } | null;

export function AdminAcademiesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.academiesManage);
  const canSeeCourses = permissions.has(PERMISSIONS.coursesView);
  const [dialog, setDialog] = useState<DialogState>(null);
  const academies = useAdminAcademies();
  const visibility = useAcademyVisibility();
  const remove = useDeleteAcademy();
  const suggestedNumber = Math.max(0, ...(academies.data ?? []).map((academy) => academy.number)) + 1;

  const columns: Column<AdminAcademy>[] = [
    {
      key: 'name',
      header: t('common:fields.name'),
      primary: true,
      cell: (row) => <LocalizedName name={row.name} original={row.nameAr} />,
    },
    { key: 'number', header: t('common:fields.number'), cell: (row) => format.number(row.number) },
    { key: 'specialization', header: t('common:fields.specialization'), cell: (row) => <span dir="auto">{row.specialization}</span> },
    {
      key: 'translations',
      header: t('common:translations.column'),
      cell: (row) => <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" />,
    },
    { key: 'courses', header: t('academies.courseCount'), cell: (row) => format.number(row.courseCount) },
    {
      key: 'visibility',
      header: t('common:fields.visibility'),
      cell: (row) => <Badge tone={row.isVisible ? 'green' : 'neutral'}>{row.isVisible ? t('common:fields.visible') : t('common:fields.hidden')}</Badge>,
    },
  ];

  return (
    <AdminPage
      title={t('nav.academies')}
      description={t('academies.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('academies.add')}
          </Button>
        ) : null
      }
    >
      {academies.isError ? (
        <ErrorState error={academies.error} onRetry={() => void academies.refetch()} />
      ) : (
        <DataTable
          caption={t('nav.academies')}
          columns={columns}
          rows={academies.data}
          rowKey={(row) => row.id}
          loading={academies.isPending}
          actions={(row) => (
            <RowActions
              actions={[
                {
                  key: 'courses',
                  label: t('academies.openCourses'),
                  icon: <BookOpenText aria-hidden="true" className="size-5" />,
                  hidden: !canSeeCourses,
                  to: `/admin/courses?academy=${row.id}`,
                },
                {
                  key: 'edit',
                  label: t('common:actions.edit'),
                  icon: <Pencil aria-hidden="true" className="size-5" />,
                  hidden: !canManage,
                  onClick: () => setDialog({ kind: 'edit', academy: row }),
                },
                {
                  key: 'visibility',
                  label: row.isVisible ? t('common:actions.hide') : t('common:actions.show'),
                  icon: row.isVisible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                  hidden: !canManage,
                  disabled: visibility.isPending,
                  onClick: () => visibility.mutate({ id: row.id, isVisible: !row.isVisible }),
                },
                {
                  key: 'delete',
                  label: t('common:actions.delete'),
                  icon: <Trash2 aria-hidden="true" className="size-5" />,
                  tone: 'danger',
                  hidden: !canManage,
                  onClick: () => setDialog({ kind: 'delete', academy: row }),
                },
              ]}
            />
          )}
        />
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <AcademyFormDialog
          key={dialog.kind === 'edit' ? dialog.academy.id : 'new'}
          academy={dialog.kind === 'edit' ? dialog.academy : null}
          suggestedNumber={suggestedNumber}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.academy.name }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.academy.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
