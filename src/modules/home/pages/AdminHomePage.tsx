import { ArrowDown, ArrowUp, CalendarClock, Eye, EyeOff, ImageOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, AdminPage } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Spinner } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import { thumbnailUrl } from '@/shared/utils/storedImages';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { HeroBannerDialog } from '../components/HeroBannerDialog';
import { HomeRowDialog } from '../components/HomeRowDialog';
import { SectionScheduleDialog } from '../components/SectionScheduleDialog';
import {
  useAdminBanners,
  useAdminHomeRows,
  useAdminHomeSections,
  useDeleteBanner,
  useDeleteHomeRow,
  useReorderBanners,
  useReorderHomeRows,
  useSaveHomeSections,
} from '../hooks/useAdminHome';
import type { AdminHeroBanner, AdminHomeRow, AdminHomeSection, HomeSectionInput } from '../types/home.types';

type ScheduleState = 'shown' | 'scheduled' | 'expired' | 'off';

const STATE_TONES: Readonly<Record<ScheduleState, BadgeTone>> = { shown: 'green', scheduled: 'gold', expired: 'neutral', off: 'neutral' };

/** Why something is or is not on the home page right now. The API says whether it is shown; the dates say why not. */
function scheduleState(item: { isShownNow: boolean; startsAt: string | null; endsAt: string | null }, switchedOn: boolean): ScheduleState {
  if (!switchedOn) {
    return 'off';
  }

  if (item.isShownNow) {
    return 'shown';
  }

  return item.endsAt && new Date(item.endsAt).getTime() <= Date.now() ? 'expired' : 'scheduled';
}

function useScheduleText(): (item: { startsAt: string | null; endsAt: string | null }) => string {
  const { t } = useTranslation('admin');
  const format = useFormatters();

  return (item) => {
    const parts = [
      item.startsAt ? t('home.schedule.from', { date: format.dateTime(item.startsAt) }) : null,
      item.endsAt ? t('home.schedule.until', { date: format.dateTime(item.endsAt) }) : null,
    ].filter(Boolean);

    return parts.length > 0 ? parts.join(' · ') : t('home.schedule.always');
  };
}

function swapped<T>(items: readonly T[], index: number, offset: -1 | 1): T[] | null {
  const target = index + offset;

  if (index < 0 || target < 0 || target >= items.length) {
    return null;
  }

  const ordered = [...items];
  const [moved] = ordered.splice(index, 1);

  if (moved === undefined) {
    return null;
  }

  ordered.splice(target, 0, moved);

  return ordered;
}

type BannerDialog = { kind: 'create' } | { kind: 'edit'; banner: AdminHeroBanner } | { kind: 'delete'; banner: AdminHeroBanner } | null;

function BannersCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const banners = useAdminBanners();
  const remove = useDeleteBanner();
  const reorder = useReorderBanners();
  const scheduleText = useScheduleText();
  const [dialog, setDialog] = useState<BannerDialog>(null);
  const rows = banners.data ?? [];

  const move = (index: number, offset: -1 | 1) => {
    const ordered = swapped(rows, index, offset);

    if (ordered) {
      reorder.mutate(ordered.map((banner) => banner.id));
    }
  };

  return (
    <AdminCard
      title={t('home.banners.title')}
      action={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('home.banners.add')}
          </Button>
        ) : null
      }
    >
      <p className="text-base text-ink-muted">{t('home.banners.hint')}</p>

      {banners.isError ? (
        <ErrorState error={banners.error} onRetry={() => void banners.refetch()} />
      ) : banners.isPending ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title={t('home.banners.empty')} />
      ) : (
        <ol aria-label={t('home.banners.title')} className="flex flex-col gap-3">
          {rows.map((banner, index) => {
            const state = scheduleState(banner, banner.isActive);

            return (
              <li key={banner.id} className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row sm:items-center">
                <SmartImage
                  src={banner.imageUrl ? thumbnailUrl(banner.imageUrl, 320) : null}
                  alt=""
                  className="aspect-video w-full shrink-0 rounded-xl bg-mist sm:w-44"
                  fallback={
                    <span className="flex size-full items-center justify-center text-ink-muted">
                      <ImageOff aria-hidden="true" className="size-7" />
                    </span>
                  }
                />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <LocalizedName name={banner.title} original={banner.titleAr} />
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATE_TONES[state]}>{t(`home.state.${state}`)}</Badge>
                    {banner.stationName ? <Badge tone="neutral">{banner.stationName}</Badge> : null}
                    <TranslationBadges codes={translatedLanguageCodes(banner.translations)} source="ar" />
                  </div>
                  <p className="text-sm text-ink-muted">{scheduleText(banner)}</p>
                </div>
                {canManage ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <RowActions
                      actions={[
                        { key: 'up', label: t('stations.moveUp'), icon: <ArrowUp aria-hidden="true" className="size-5" />, disabled: reorder.isPending || index === 0, onClick: () => move(index, -1) },
                        {
                          key: 'down',
                          label: t('stations.moveDown'),
                          icon: <ArrowDown aria-hidden="true" className="size-5" />,
                          disabled: reorder.isPending || index === rows.length - 1,
                          onClick: () => move(index, 1),
                        },
                        { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'edit', banner }) },
                        {
                          key: 'delete',
                          label: t('common:actions.delete'),
                          icon: <Trash2 aria-hidden="true" className="size-5" />,
                          tone: 'danger',
                          onClick: () => setDialog({ kind: 'delete', banner }),
                        },
                      ]}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <HeroBannerDialog key={dialog.kind === 'edit' ? dialog.banner.id : 'new'} banner={dialog.kind === 'edit' ? dialog.banner : null} onClose={() => setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.banner.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.banner.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminCard>
  );
}

type RowDialog = { kind: 'create' } | { kind: 'edit'; row: AdminHomeRow } | { kind: 'delete'; row: AdminHomeRow } | null;

/** The rows of content an administrator adds under the content showcase: composed by hand, or kept up to date by the API. */
function RowsCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const rows = useAdminHomeRows();
  const remove = useDeleteHomeRow();
  const reorder = useReorderHomeRows();
  const scheduleText = useScheduleText();
  const [dialog, setDialog] = useState<RowDialog>(null);
  const items = rows.data ?? [];

  const move = (index: number, offset: -1 | 1) => {
    const ordered = swapped(items, index, offset);

    if (ordered) {
      reorder.mutate(ordered.map((row) => row.id));
    }
  };

  return (
    <AdminCard
      title={t('home.rows.title')}
      action={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('home.rows.add')}
          </Button>
        ) : null
      }
    >
      <p className="text-base text-ink-muted">{t('home.rows.hint')}</p>

      {rows.isError ? (
        <ErrorState error={rows.error} onRetry={() => void rows.refetch()} />
      ) : rows.isPending ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={t('home.rows.empty')} />
      ) : (
        <ol aria-label={t('home.rows.title')} className="flex flex-col gap-3">
          {items.map((row, index) => {
            const state = scheduleState(row, row.isActive);

            return (
              <li key={row.id} className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <LocalizedName name={row.title} original={row.titleAr} />
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATE_TONES[state]}>{t(`home.state.${state}`)}</Badge>
                    <Badge tone="neutral">{t(`home.rows.selections.${row.selection}`)}</Badge>
                    {row.contentType ? <Badge tone="neutral">{t(`common:enums.contentType.${row.contentType}`)}</Badge> : null}
                    {row.stationName ? <Badge tone="neutral">{row.stationName}</Badge> : null}
                    <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" />
                  </div>
                  <p className="text-sm text-ink-muted">
                    {scheduleText(row)} · {t('home.rows.shownCount', { formatted: format.number(row.shownItemCount) })}
                  </p>
                  {/* A row with nothing to show is left out of the page: say so where the administrator decides about it. */}
                  {row.shownItemCount === 0 ? <p className="text-sm font-medium text-danger">{t('home.rows.emptyNow')}</p> : null}
                </div>
                {canManage ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <RowActions
                      actions={[
                        { key: 'up', label: t('stations.moveUp'), icon: <ArrowUp aria-hidden="true" className="size-5" />, disabled: reorder.isPending || index === 0, onClick: () => move(index, -1) },
                        {
                          key: 'down',
                          label: t('stations.moveDown'),
                          icon: <ArrowDown aria-hidden="true" className="size-5" />,
                          disabled: reorder.isPending || index === items.length - 1,
                          onClick: () => move(index, 1),
                        },
                        { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'edit', row }) },
                        { key: 'delete', label: t('common:actions.delete'), icon: <Trash2 aria-hidden="true" className="size-5" />, tone: 'danger', onClick: () => setDialog({ kind: 'delete', row }) },
                      ]}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <HomeRowDialog key={dialog.kind === 'edit' ? dialog.row.id : 'new'} row={dialog.kind === 'edit' ? dialog.row : null} onClose={() => setDialog(null)} />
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

function toInput(section: AdminHomeSection): HomeSectionInput {
  return { key: section.key, isEnabled: section.isEnabled, startsAt: section.startsAt, endsAt: section.endsAt };
}

function SectionsCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const sections = useAdminHomeSections();
  const save = useSaveHomeSections();
  const scheduleText = useScheduleText();
  const [scheduling, setScheduling] = useState<AdminHomeSection | null>(null);
  const rows = sections.data ?? [];

  // Every change sends the whole list: its order is the order of the page.
  const change = (key: string, patch: Partial<HomeSectionInput>, onSuccess?: () => void) =>
    save.mutate(
      rows.map((section) => (section.key === key ? { ...toInput(section), ...patch } : toInput(section))),
      { onSuccess },
    );

  const move = (index: number, offset: -1 | 1) => {
    const ordered = swapped(rows, index, offset);

    if (ordered) {
      save.mutate(ordered.map(toInput));
    }
  };

  return (
    <AdminCard title={t('home.sections.title')}>
      <p className="text-base text-ink-muted">{t('home.sections.hint')}</p>

      {sections.isError ? (
        <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />
      ) : sections.isPending ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <ol aria-label={t('home.sections.title')} className="flex flex-col gap-3">
          {rows.map((section, index) => {
            const state = scheduleState(section, section.isEnabled);
            const name = t(`home.sections.names.${section.key}`);

            return (
              <li key={section.key} className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="text-lg font-bold text-primary">{name}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATE_TONES[state]}>{t(`home.state.${state}`)}</Badge>
                    <span className="text-sm text-ink-muted">{scheduleText(section)}</span>
                  </div>
                </div>
                {canManage ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <RowActions
                      actions={[
                        { key: 'up', label: t('stations.moveUp'), icon: <ArrowUp aria-hidden="true" className="size-5" />, disabled: save.isPending || index === 0, onClick: () => move(index, -1) },
                        {
                          key: 'down',
                          label: t('stations.moveDown'),
                          icon: <ArrowDown aria-hidden="true" className="size-5" />,
                          disabled: save.isPending || index === rows.length - 1,
                          onClick: () => move(index, 1),
                        },
                        {
                          key: 'toggle',
                          label: section.isEnabled ? t('home.disable') : t('home.enable'),
                          icon: section.isEnabled ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                          disabled: save.isPending,
                          onClick: () => change(section.key, { isEnabled: !section.isEnabled }),
                        },
                        {
                          key: 'schedule',
                          label: t('home.schedule.set'),
                          icon: <CalendarClock aria-hidden="true" className="size-5" />,
                          disabled: save.isPending,
                          onClick: () => setScheduling(section),
                        },
                      ]}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      {scheduling ? (
        <SectionScheduleDialog
          section={scheduling}
          name={t(`home.sections.names.${scheduling.key}`)}
          saving={save.isPending}
          onClose={() => setScheduling(null)}
          onSave={(startsAt, endsAt) => change(scheduling.key, { startsAt, endsAt }, () => setScheduling(null))}
        />
      ) : null}
    </AdminCard>
  );
}

/** What visitors meet first: the banners at the top of the home page, and the sections below them. */
export function AdminHomePage() {
  const { t } = useTranslation('admin');
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.settingsManage);

  return (
    <AdminPage title={t('nav.home')} description={t('home.subtitle')}>
      <BannersCard canManage={canManage} />
      <SectionsCard canManage={canManage} />
      <RowsCard canManage={canManage} />
    </AdminPage>
  );
}
