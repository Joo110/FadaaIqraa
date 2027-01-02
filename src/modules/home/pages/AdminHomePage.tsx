import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, CalendarClock, Eye, EyeOff, GripVertical, ImageOff, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useUpdateSettings } from '@/modules/platform/hooks/useAdminPlatform';
import { AdminCard, AdminPage } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { moved, usePointerSort } from '@/shared/hooks/usePointerSort';
import { Badge, Button, CheckboxField, ConfirmDialog, EmptyState, ErrorState, Spinner, Tabs, TextField } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import { cn } from '@/shared/utils/cn';
import { thumbnailUrl } from '@/shared/utils/storedImages';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { HeroBannerDialog } from '../components/HeroBannerDialog';
import { HomeRowDialog } from '../components/HomeRowDialog';
import { HubSectionsCard } from '../components/HubSectionsCard';
import { SectionScheduleDialog } from '../components/SectionScheduleDialog';
import { SectionTemplatesDialog } from '../components/SectionTemplatesDialog';
import {
  adminHomeKeys,
  useAddRecommendedSections,
  useAdminBanners,
  useAdminHomeLayout,
  useDeleteBanner,
  useDeleteHomeRow,
  useReorderBanners,
  useSaveHomeOrder,
  useSaveHomeRow,
  useSaveHomeSections,
} from '../hooks/useAdminHome';
import { HOME_MAX_SECTIONS_LIMIT, HOME_PAGE_KEYS, isHomePageKey, isHubKey } from '../types/home.types';
import type {
  AdminHeroBanner,
  AdminHomeLayout,
  AdminHomeLayoutEntry,
  AdminHomeRow,
  AdminHomeSection,
  HomeLayoutOrderEntry,
  HomePageKey,
  HomeSectionInput,
  SaveHomeRowRequest,
} from '../types/home.types';

type ScheduleState = 'shown' | 'scheduled' | 'expired' | 'off';

/** A section made from a template has its title in every language; the list names a few and counts the rest. */
const MAX_NAMED_LANGUAGES = 3;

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
                    {(banner.contentTitle ?? banner.broadcastTitle) ? (
                      <Badge tone="gold">
                        <span dir="auto">{banner.contentTitle ?? banner.broadcastTitle}</span>
                      </Badge>
                    ) : null}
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

function toInput(section: AdminHomeSection): HomeSectionInput {
  return { key: section.key, isEnabled: section.isEnabled, startsAt: section.startsAt, endsAt: section.endsAt };
}

/** A section as the API takes it back: used to change one thing about it without opening its editor. */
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

function entryKey(entry: AdminHomeLayoutEntry): string {
  return entry.kind === 'block' ? `block:${entry.block.key}` : `section:${entry.row.id}`;
}

function toOrder(entry: AdminHomeLayoutEntry): HomeLayoutOrderEntry {
  return entry.kind === 'block' ? { kind: 'block', key: entry.block.key } : { kind: 'section', id: entry.row.id };
}

type LayoutDialog =
  | { kind: 'templates' }
  | { kind: 'create' }
  | { kind: 'edit'; row: AdminHomeRow }
  | { kind: 'delete'; row: AdminHomeRow }
  | { kind: 'schedule'; block: AdminHomeSection }
  | null;

/**
 * The home page as one list: the built-in blocks and the sections an administrator adds, in the order visitors get
 * them. A line is moved by dragging its handle, with the arrow keys on the handle, or with its arrow buttons.
 */
function LayoutCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const toast = useToast();
  const queryClient = useQueryClient();
  const layout = useAdminHomeLayout();
  const saveOrder = useSaveHomeOrder();
  const saveBlocks = useSaveHomeSections();
  const saveRow = useSaveHomeRow();
  const removeRow = useDeleteHomeRow();
  const addRecommended = useAddRecommendedSections();
  const scheduleText = useScheduleText();
  const [dialog, setDialog] = useState<LayoutDialog>(null);
  // The order the administrator just chose is shown at once, and replaced by what the API stored when it answers.
  const [chosen, setChosen] = useState<AdminHomeLayoutEntry[] | null>(null);
  const entries = chosen ?? layout.data?.entries ?? [];
  const busy = saveOrder.isPending || saveBlocks.isPending || saveRow.isPending;

  const move = (from: number, to: number) => {
    if (busy || to < 0 || to >= entries.length || from === to) {
      return;
    }

    const ordered = moved(entries, from, to);

    setChosen(ordered);
    saveOrder.mutate(ordered.map(toOrder), {
      onSuccess: (stored) => queryClient.setQueryData<AdminHomeLayout>(adminHomeKeys.layout, stored),
      onSettled: () => setChosen(null),
    });
  };

  const sort = usePointerSort(entries.length, move, !canManage || busy);

  // The blocks are saved as one list, in the order they have among themselves.
  const changeBlock = (key: string, patch: Partial<HomeSectionInput>, onSuccess?: () => void) =>
    saveBlocks.mutate(
      entries.flatMap((entry) => (entry.kind === 'block' ? [entry.block.key === key ? { ...toInput(entry.block), ...patch } : toInput(entry.block)] : [])),
      { onSuccess },
    );

  const recommend = () =>
    addRecommended.mutate(undefined, {
      onSuccess: (added) =>
        added.length > 0 ? toast.success(t('home.layout.recommendedAdded', { formatted: format.number(added.length) })) : toast.info(t('home.layout.recommendedNone')),
    });

  return (
    <AdminCard
      title={t('home.layout.title')}
      action={
        canManage ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" icon={<Sparkles aria-hidden="true" className="size-5" />} loading={addRecommended.isPending} onClick={recommend}>
              {t('home.layout.addRecommended')}
            </Button>
            <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'templates' })}>
              {t('home.layout.addSection')}
            </Button>
          </div>
        ) : null
      }
    >
      <p className="text-base text-ink-muted">{t('home.layout.hint')}</p>
      {canManage ? <p className="text-sm text-ink-muted">{t('home.layout.recommendedHint')}</p> : null}

      {layout.isError ? (
        <ErrorState error={layout.error} onRetry={() => void layout.refetch()} />
      ) : layout.isPending ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : entries.length === 0 ? (
        <EmptyState title={t('home.layout.empty')} />
      ) : (
        <ol ref={sort.listRef} aria-label={t('home.layout.title')} className="flex flex-col gap-3">
          {entries.map((entry, index) => {
            const isBlock = entry.kind === 'block';
            const name = isBlock ? t(`home.sections.names.${entry.block.key}`) : entry.row.title;
            const state = isBlock ? scheduleState(entry.block, entry.block.isEnabled) : scheduleState(entry.row, entry.row.isActive);
            const switchedOn = isBlock ? entry.block.isEnabled : entry.row.isActive;
            const held = sort.dragging === index;

            return (
              <li
                key={entryKey(entry)}
                ref={sort.itemRef(index)}
                style={sort.itemStyle(index)}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border bg-surface p-4 sm:flex-row sm:items-center',
                  held ? 'border-primary shadow-raised' : 'border-line',
                  sort.dragging !== null && !held ? 'motion-safe:transition-transform motion-safe:duration-150' : '',
                )}
              >
                {canManage ? (
                  <button
                    type="button"
                    aria-label={t('home.layout.drag', { name })}
                    title={t('home.layout.drag', { name })}
                    // Not switched off while a move is being stored: a button that is switched off loses the focus,
                    // and the next press of an arrow key would go nowhere. Presses during that moment are ignored.
                    aria-disabled={busy}
                    className={cn(
                      'hidden size-10 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-mist hover:text-primary sm:inline-flex',
                      held ? 'cursor-grabbing' : 'cursor-grab',
                    )}
                    {...sort.handleProps(index)}
                  >
                    <GripVertical aria-hidden="true" className="size-5" />
                  </button>
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {isBlock ? (
                    <span className="text-lg font-bold text-primary">{name}</span>
                  ) : (
                    <span className="text-lg">
                      <LocalizedName name={entry.row.title} original={entry.row.titleAr} />
                    </span>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATE_TONES[state]}>{t(`home.state.${state}`)}</Badge>
                    <Badge tone="neutral">{isBlock ? t('home.layout.block') : t(`home.rows.selections.${entry.row.selection}`)}</Badge>
                    {!isBlock && entry.row.contentType ? <Badge tone="neutral">{t(`common:enums.contentType.${entry.row.contentType}`)}</Badge> : null}
                    {!isBlock && entry.row.stationName ? <Badge tone="neutral">{entry.row.stationName}</Badge> : null}
                    {!isBlock && entry.row.categoryName ? <Badge tone="neutral">{entry.row.categoryName}</Badge> : null}
                    {!isBlock && entry.row.podcastCategoryName ? <Badge tone="neutral">{entry.row.podcastCategoryName}</Badge> : null}
                    {!isBlock ? <TranslationBadges codes={translatedLanguageCodes(entry.row.translations)} source="ar" max={MAX_NAMED_LANGUAGES} /> : null}
                  </div>
                  <p className="text-sm text-ink-muted">
                    {scheduleText(isBlock ? entry.block : entry.row)}
                    {!isBlock && !entry.row.isPersonal ? ` · ${t('home.rows.shownCount', { formatted: format.number(entry.row.shownItemCount) })}` : ''}
                  </p>
                  {/* A section with nothing to show is left out of the page: say so where the administrator decides about it. */}
                  {!isBlock && !entry.row.isPersonal && entry.row.shownItemCount === 0 ? <p className="text-sm font-medium text-danger">{t('home.rows.emptyNow')}</p> : null}
                </div>
                {canManage ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <RowActions
                      actions={[
                        { key: 'up', label: t('stations.moveUp'), icon: <ArrowUp aria-hidden="true" className="size-5" />, disabled: index === 0, onClick: () => move(index, index - 1) },
                        {
                          key: 'down',
                          label: t('stations.moveDown'),
                          icon: <ArrowDown aria-hidden="true" className="size-5" />,
                          disabled: index === entries.length - 1,
                          onClick: () => move(index, index + 1),
                        },
                        {
                          key: 'toggle',
                          label: switchedOn ? t('home.disable') : t('home.enable'),
                          icon: switchedOn ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                          disabled: busy,
                          onClick: () =>
                            isBlock
                              ? changeBlock(entry.block.key, { isEnabled: !entry.block.isEnabled })
                              : saveRow.mutate({ id: entry.row.id, request: { ...toRequest(entry.row), isActive: !entry.row.isActive } }),
                        },
                        {
                          key: 'schedule',
                          label: t('home.schedule.set'),
                          icon: <CalendarClock aria-hidden="true" className="size-5" />,
                          hidden: !isBlock,
                          disabled: busy,
                          onClick: () => (isBlock ? setDialog({ kind: 'schedule', block: entry.block }) : undefined),
                        },
                        {
                          key: 'edit',
                          label: t('common:actions.edit'),
                          icon: <Pencil aria-hidden="true" className="size-5" />,
                          hidden: isBlock,
                          onClick: () => (isBlock ? undefined : setDialog({ kind: 'edit', row: entry.row })),
                        },
                        {
                          key: 'delete',
                          label: t('common:actions.delete'),
                          icon: <Trash2 aria-hidden="true" className="size-5" />,
                          tone: 'danger',
                          hidden: isBlock,
                          onClick: () => (isBlock ? undefined : setDialog({ kind: 'delete', row: entry.row })),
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

      {dialog?.kind === 'templates' ? (
        <SectionTemplatesDialog onClose={() => setDialog(null)} onCustom={() => setDialog({ kind: 'create' })} onNeedsItems={(row) => setDialog({ kind: 'edit', row })} />
      ) : null}
      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <HomeRowDialog key={dialog.kind === 'edit' ? dialog.row.id : 'new'} row={dialog.kind === 'edit' ? dialog.row : null} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'schedule' ? (
        <SectionScheduleDialog
          section={dialog.block}
          name={t(`home.sections.names.${dialog.block.key}`)}
          saving={saveBlocks.isPending}
          onClose={() => setDialog(null)}
          onSave={(startsAt, endsAt) => changeBlock(dialog.block.key, { startsAt, endsAt }, () => setDialog(null))}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.row.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={removeRow.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            removeRow.mutate(dialog.row.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminCard>
  );
}

const MAX_SECTIONS_KEY = 'homepage.maxSections';
const AUTO_FEATURED_KEY = 'homepage.autoFeaturedHero';

function PageSettingsForm({ layout, canManage }: { layout: AdminHomeLayout; canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const queryClient = useQueryClient();
  const save = useUpdateSettings();
  const [maxSections, setMaxSections] = useState(String(layout.maxSections));
  const [autoFeatured, setAutoFeatured] = useState(layout.autoFeaturedHero);
  const count = /^\d{1,2}$/.test(maxSections.trim()) ? Number(maxSections.trim()) : Number.NaN;
  const valid = count >= 1 && count <= HOME_MAX_SECTIONS_LIMIT;
  const changed = count !== layout.maxSections || autoFeatured !== layout.autoFeaturedHero;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!valid) {
      return;
    }

    save.mutate(
      [
        { key: MAX_SECTIONS_KEY, value: String(count) },
        { key: AUTO_FEATURED_KEY, value: autoFeatured ? 'true' : 'false' },
      ],
      { onSuccess: () => void queryClient.invalidateQueries({ queryKey: adminHomeKeys.root }) },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <TextField
        label={t('home.layout.maxSections')}
        type="number"
        inputMode="numeric"
        min={1}
        max={HOME_MAX_SECTIONS_LIMIT}
        required
        disabled={!canManage}
        hint={t('home.layout.maxSectionsHint')}
        error={valid ? undefined : t('home.layout.maxSectionsHint')}
        value={maxSections}
        onChange={(event) => setMaxSections(event.target.value)}
      />
      <CheckboxField
        label={t('home.layout.autoFeatured')}
        description={t('home.layout.autoFeaturedHint')}
        disabled={!canManage}
        checked={autoFeatured}
        onChange={(event) => setAutoFeatured(event.target.checked)}
        className="sm:col-span-2"
      />
      {canManage ? (
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!changed || !valid}>
            {t('common:actions.save')}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function PageSettingsCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation('admin');
  const layout = useAdminHomeLayout();

  return (
    <AdminCard title={t('home.layout.settings')}>
      {layout.isError ? (
        <ErrorState error={layout.error} onRetry={() => void layout.refetch()} />
      ) : layout.isPending ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        // The form starts again from what the API holds whenever that changes.
        <PageSettingsForm key={`${layout.data.maxSections}:${String(layout.data.autoFeaturedHero)}`} layout={layout.data} canManage={canManage} />
      )}
    </AdminCard>
  );
}

/**
 * What visitors meet first: the banners at the top of the home page, and the blocks and sections below them. The
 * themed pages are composed here as well, one at a time; which page is open is kept in the address.
 */
export function AdminHomePage() {
  const { t } = useTranslation('admin');
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.settingsManage);
  const [params, setParams] = useSearchParams();
  const asked = params.get('page');
  const page: HomePageKey = isHomePageKey(asked) ? asked : 'home';

  return (
    <AdminPage title={t('nav.home')} description={t('home.subtitle')}>
      <Tabs
        label={t('home.pages.label')}
        tabs={HOME_PAGE_KEYS.map((key) => ({ id: key, label: t(`home.pages.names.${key}`) }))}
        value={page}
        onChange={(next) => setParams(next === 'home' ? {} : { page: next }, { replace: true })}
      />
      {isHubKey(page) ? (
        <HubSectionsCard key={page} page={page} canManage={canManage} />
      ) : (
        <>
          <BannersCard canManage={canManage} />
          <LayoutCard canManage={canManage} />
          <PageSettingsCard canManage={canManage} />
        </>
      )}
    </AdminPage>
  );
}
