import { CircleCheck, CircleOff, Pencil, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AdminPage } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { RowActions } from '@/shared/components/admin/RowActions';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, DataTable, ErrorState } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { LanguageFormDialog } from '../components/LanguageFormDialog';
import { useAdminLanguages, useDefaultLanguage, useLanguageStatus } from '../hooks/useAdminPlatform';
import type { ContentLanguage } from '../types/platform.types';

type DialogState = { kind: 'create' } | { kind: 'edit'; language: ContentLanguage } | null;

export function AdminLanguagesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const [dialog, setDialog] = useState<DialogState>(null);
  const languages = useAdminLanguages();
  const status = useLanguageStatus();
  const makeDefault = useDefaultLanguage();
  const nextDisplayOrder = Math.max(0, ...(languages.data ?? []).map((language) => language.displayOrder)) + 1;

  const columns: Column<ContentLanguage>[] = [
    {
      key: 'name',
      header: t('languages.nativeName'),
      primary: true,
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-bold text-primary">
            <bdi>{row.nativeName}</bdi>
          </span>
          <span dir="ltr" className="text-sm font-normal text-ink-muted">
            {row.name}
          </span>
        </span>
      ),
    },
    { key: 'code', header: t('languages.code'), cell: (row) => <span dir="ltr">{row.code}</span> },
    { key: 'direction', header: t('languages.direction'), cell: (row) => (row.isRightToLeft ? t('languages.rtlShort') : t('languages.ltrShort')) },
    { key: 'order', header: t('common:fields.displayOrder'), cell: (row) => format.number(row.displayOrder) },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => (
        <span className="flex flex-wrap gap-1.5">
          <Badge tone={row.isActive ? 'green' : 'neutral'}>{row.isActive ? t('common:fields.active') : t('common:fields.inactive')}</Badge>
          {row.isDefault ? <Badge tone="gold">{t('languages.default')}</Badge> : null}
        </span>
      ),
    },
  ];

  return (
    <AdminPage
      title={t('nav.languages')}
      description={t('languages.subtitle')}
      actions={
        <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
          {t('languages.add')}
        </Button>
      }
    >
      <FormNotice tone="info">{t('languages.scopeNotice')}</FormNotice>
      {languages.isError ? (
        <ErrorState error={languages.error} onRetry={() => void languages.refetch()} />
      ) : (
        <DataTable
          caption={t('nav.languages')}
          columns={columns}
          rows={languages.data}
          rowKey={(row) => row.id}
          loading={languages.isPending}
          actions={(row) => (
            <RowActions
              actions={[
                { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'edit', language: row }) },
                {
                  key: 'status',
                  label: row.isActive ? t('common:actions.deactivate') : t('common:actions.activate'),
                  icon: row.isActive ? <CircleOff aria-hidden="true" className="size-5" /> : <CircleCheck aria-hidden="true" className="size-5" />,
                  hidden: row.isDefault,
                  disabled: status.isPending,
                  onClick: () => status.mutate({ id: row.id, isActive: !row.isActive }),
                },
                {
                  key: 'default',
                  label: t('languages.makeDefault'),
                  icon: <Star aria-hidden="true" className="size-5" />,
                  hidden: row.isDefault,
                  disabled: makeDefault.isPending,
                  onClick: () => makeDefault.mutate(row.id),
                },
              ]}
            />
          )}
        />
      )}
      {dialog ? (
        <LanguageFormDialog
          key={dialog.kind === 'edit' ? dialog.language.id : 'new'}
          language={dialog.kind === 'edit' ? dialog.language : null}
          nextDisplayOrder={nextDisplayOrder}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </AdminPage>
  );
}
