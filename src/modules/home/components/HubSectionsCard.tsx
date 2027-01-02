import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { AdminCard } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Spinner } from '@/shared/ui';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { useAdminHomeRows, useDeleteHomeRow, useReorderHomeRows, useSaveHomeRow } from '../hooks/useAdminHome';
import { HUB_PATHS } from '../types/home.types';
import type { AdminHomeRow, HubKey, SaveHomeRowRequest } from '../types/home.types';

import { HomeRowDialog } from './HomeRowDialog';
import { SectionTemplatesDialog } from './SectionTemplatesDialog';

const MAX_NAMED_LANGUAGES = 3;

type HubDialog = { kind: 'templates' } | { kind: 'create' } | { kind: 'edit'; row: AdminHomeRow } | { kind: 'delete'; row: AdminHomeRow } | null;

/** A section as the API takes it back: used to switch it on or off without opening its editor. */
function toRequest(row: AdminHomeRow): SaveHomeRowRequest {
  return {
    titleAr: row.titleAr,
    selection: row.selection,
    contentType: row.contentType,
    stationId: row.stationId,
    style: row.style,
    categoryId: row.categoryId,
    contentLanguage: row.contentLanguage,
    ageGroup: row.ageGroup,
    childrenOnly: row.childrenOnly,
    rightsType: row.rightsType,
    minDurationSeconds: row.minDurationSeconds,
    maxDurationSeconds: row.maxDurationSeconds,
    periodDays: row.periodDays,
    podcastCategoryId: row.podcastCategoryId,
    targetLanguages: row.targetLanguages,
    itemCount: row.itemCount,
    contentItemIds: row.items.map((item) => item.contentItemId),
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    isActive: row.isActive,
    translations: row.translations,
  };
}

/**
 * The sections of one themed page, in the order visitors get them. A themed page is made of sections only, with
 * the same rules as the sections of the home page; it appears on the site once one of them has something to show.
 */
export function HubSectionsCard({ page, canManage }: { page: HubKey; canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const rows = useAdminHomeRows(page);
  const save = useSaveHomeRow();
  const remove = useDeleteHomeRow();
  const reorder = useReorderHomeRows();
  const [dialog, setDialog] = useState<HubDialog>(null);
  const sections = rows.data ?? [];
  const busy = save.isPending || reorder.isPending;

  const move = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    const moved = sections[index];

    if (busy || !moved || target < 0 || target >= sections.length) {
      return;
    }

    const ordered = sections.filter((_, position) => position !== index);

    ordered.splice(target, 0, moved);
    reorder.mutate(ordered.map((row) => row.id));
  };

  return (
    <AdminCard
      title={t('home.hub.title')}
      action={
        <div className="flex flex-wrap items-center gap-3">
          <Link to={HUB_PATHS[page]} className="inline-flex items-center gap-1.5 text-base font-semibold text-primary underline-offset-4 hover:underline">
            <ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            {t('home.hub.open')}
          </Link>
          {canManage ? (
            <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'templates' })}>
              {t('home.layout.addSection')}
            </Button>
          ) : null}
        </div>
      }
    >
      <p className="text-base text-ink-muted">{t('home.hub.hint')}</p>
      {page === 'ramadan' ? (
        <p className="text-base text-ink-muted">
          {t('home.hub.ramadanHint')}{' '}
          <Link to="/admin/settings?group=season" className="font-semibold text-primary underline-offset-4 hover:underline">
            {t('home.hub.seasonSettings')}
          </Link>
        </p>
      ) : null}
      {page === 'quran' ? <p className="text-base text-ink-muted">{t('home.hub.quranHint')}</p> : null}

      {rows.isError ? (
        <ErrorState error={rows.error} onRetry={() => void rows.refetch()} />
      ) : rows.isPending ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : sections.length === 0 ? (
        <EmptyState title={t('home.hub.empty')} description={t('home.hub.emptyHint')} />
      ) : (
        <ol aria-label={t('home.hub.title')} className="flex flex-col gap-3">
          {sections.map((row, index) => (
            <li key={row.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="text-lg">
                  <LocalizedName name={row.title} original={row.titleAr} />
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={row.isShownNow ? 'green' : 'neutral'}>{t(row.isShownNow ? 'home.state.shown' : row.isActive ? 'home.state.scheduled' : 'home.state.off')}</Badge>
                  <Badge tone="neutral">{t(`home.rows.selections.${row.selection}`)}</Badge>
                  {row.contentType ? <Badge tone="neutral">{t(`common:enums.contentType.${row.contentType}`)}</Badge> : null}
                  {row.stationName ? <Badge tone="neutral">{row.stationName}</Badge> : null}
                  {row.categoryName ? <Badge tone="neutral">{row.categoryName}</Badge> : null}
                  {row.podcastCategoryName ? <Badge tone="neutral">{row.podcastCategoryName}</Badge> : null}
                  <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" max={MAX_NAMED_LANGUAGES} />
                </div>
                <p className="text-sm text-ink-muted">{t('home.rows.shownCount', { formatted: format.number(row.shownItemCount) })}</p>
                {/* A section with nothing to show is left out of the page: say so where the administrator decides about it. */}
                {row.shownItemCount === 0 ? <p className="text-sm font-medium text-danger">{t('home.rows.emptyNow')}</p> : null}
              </div>
              {canManage ? (
                <div className="flex shrink-0 items-center gap-1">
                  <RowActions
                    actions={[
                      { key: 'up', label: t('stations.moveUp'), icon: <ArrowUp aria-hidden="true" className="size-5" />, disabled: busy || index === 0, onClick: () => move(index, -1) },
                      {
                        key: 'down',
                        label: t('stations.moveDown'),
                        icon: <ArrowDown aria-hidden="true" className="size-5" />,
                        disabled: busy || index === sections.length - 1,
                        onClick: () => move(index, 1),
                      },
                      {
                        key: 'toggle',
                        label: row.isActive ? t('home.disable') : t('home.enable'),
                        icon: row.isActive ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                        disabled: busy,
                        onClick: () => save.mutate({ id: row.id, request: { ...toRequest(row), isActive: !row.isActive } }),
                      },
                      { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'edit', row }) },
                      {
                        key: 'delete',
                        label: t('common:actions.delete'),
                        icon: <Trash2 aria-hidden="true" className="size-5" />,
                        tone: 'danger',
                        onClick: () => setDialog({ kind: 'delete', row }),
                      },
                    ]}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      {dialog?.kind === 'templates' ? (
        <SectionTemplatesDialog page={page} onClose={() => setDialog(null)} onCustom={() => setDialog({ kind: 'create' })} onNeedsItems={(row) => setDialog({ kind: 'edit', row })} />
      ) : null}
      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <HomeRowDialog key={dialog.kind === 'edit' ? dialog.row.id : 'new'} row={dialog.kind === 'edit' ? dialog.row : null} page={page} onClose={() => setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.row.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.row.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminCard>
  );
}
