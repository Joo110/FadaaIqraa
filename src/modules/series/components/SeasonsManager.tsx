import { ArrowDown, ArrowUp, FilePlus2, ListPlus, Pencil, Plus, Trash2, Unlink } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { CONTENT_STATUS_TONES } from '@/modules/content/constants/workflow';
import { useAdminContentList } from '@/modules/content/hooks/useAdminContent';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, Dialog, DialogBody, DialogFooter, EmptyState, ErrorState, IconButton, LinkButton, Pagination, SearchInput, Spinner, TextField } from '@/shared/ui';
import { formatDuration } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useEpisodeChange, useSeasonChange } from '../hooks/useAdminSeries';
import type { AdminSeason, AdminSeries, AdminSeriesEpisode } from '../types/series.types';

const LAST_SEASON = 999;
const PICKER_PAGE_SIZE = 8;

interface SeasonDraft {
  /** The season being edited; `null` adds a new one. */
  seasonId: string | null;
  number: string;
  title: string;
}

function SeasonDialog({ series, draft, onClose }: { series: AdminSeries; draft: SeasonDraft; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const change = useSeasonChange();
  const [number, setNumber] = useState(draft.number);
  const [title, setTitle] = useState(draft.title);
  const value = Number(number);
  const valid = Number.isInteger(value) && value >= 1 && value <= LAST_SEASON;
  const taken = (series.seasons ?? []).some((season) => season.number === value && season.id !== draft.seasonId);

  const save = () => {
    const request = { number: value, title: title.trim() || null };

    change.mutate(draft.seasonId ? { kind: 'update', seriesId: series.id, seasonId: draft.seasonId, request } : { kind: 'add', seriesId: series.id, request }, { onSuccess: onClose });
  };

  return (
    <Dialog open onClose={onClose} title={draft.seasonId ? t('series.seasons.edit') : t('series.seasons.add')} size="sm">
      <DialogBody className="flex flex-col gap-4">
        <TextField
          label={t('series.seasons.number')}
          type="number"
          inputMode="numeric"
          min={1}
          max={LAST_SEASON}
          required
          value={number}
          error={!valid ? t('series.seasons.numberInvalid', { max: LAST_SEASON }) : taken ? t('series.seasons.numberTaken') : undefined}
          onChange={(event) => setNumber(event.target.value)}
        />
        <TextField label={t('series.seasons.title')} hint={t('series.seasons.titleHint')} maxLength={FIELD_LIMITS.title} value={title} onChange={(event) => setTitle(event.target.value)} />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('common:actions.cancel')}
        </Button>
        <Button variant="primary" disabled={!valid || taken} loading={change.isPending} onClick={save}>
          {t('common:actions.save')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/** Finds content that is already in the library and makes it an episode of the season. */
function EpisodePickerDialog({ series, season, onClose }: { series: AdminSeries; season: AdminSeason; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const content = useAdminContentList({ search: search || undefined, page, pageSize: PICKER_PAGE_SIZE });
  const change = useEpisodeChange();

  return (
    <Dialog open onClose={onClose} title={t('series.episodes.pickTitle')} description={t('series.seasons.name', { number: season.number })} size="lg">
      <DialogBody className="flex flex-col gap-4">
        <SearchInput
          value={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          label={t('content.searchLabel')}
        />
        {content.isError ? (
          <ErrorState error={content.error} onRetry={() => void content.refetch()} />
        ) : content.isPending ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : content.data.items.length === 0 ? (
          <EmptyState title={search ? t('common:state.emptyFiltered') : t('content.empty')} />
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {content.data.items.map((item) => {
                const here = item.seriesId === series.id;
                const elsewhere = item.seriesId !== null && !here;

                return (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <bdi className="truncate font-bold text-ink">{item.title}</bdi>
                      <span className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                        {t(`common:enums.contentType.${item.type}`)}
                        <Badge tone={CONTENT_STATUS_TONES[item.status]}>{t(`common:enums.contentStatus.${item.status}`)}</Badge>
                        {here ? <span>{t('series.episodes.alreadyHere')}</span> : null}
                        {elsewhere ? (
                          <span>
                            {t('series.episodes.inOther')} <bdi>{item.seriesTitle}</bdi>
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={here || elsewhere || change.isPending}
                      loading={change.isPending && change.variables?.kind === 'place' && change.variables.contentId === item.id}
                      icon={<Plus aria-hidden="true" className="size-4" />}
                      onClick={() => change.mutate({ kind: 'place', seriesId: series.id, contentId: item.id, request: { seasonId: season.id } })}
                    >
                      {t('series.episodes.addThis')}
                    </Button>
                  </li>
                );
              })}
            </ul>
            <Pagination page={content.data.page} totalPages={content.data.totalPages} totalCount={content.data.totalCount} onPageChange={setPage} />
          </>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="primary" onClick={onClose}>
          {t('series.episodes.pickDone')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function EpisodeRow({
  series,
  season,
  episode,
  index,
  canManage,
}: {
  series: AdminSeries;
  season: AdminSeason;
  episode: AdminSeriesEpisode;
  index: number;
  canManage: boolean;
}) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const change = useEpisodeChange();
  const seasons = series.seasons ?? [];
  const order = season.episodes.map((item) => item.contentId);

  const move = (offset: number) => {
    const target = index + offset;
    const next = [...order];
    const [moved] = next.splice(index, 1);

    if (moved === undefined || target < 0 || target >= order.length) {
      return;
    }

    next.splice(target, 0, moved);
    change.mutate({ kind: 'order', seriesId: series.id, seasonId: season.id, contentIds: next });
  };

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist text-base font-bold text-primary">{format.number(episode.episodeNumber)}</span>
      {episode.thumbnailUrl ? <img src={episode.thumbnailUrl} alt="" loading="lazy" className="aspect-video w-24 shrink-0 rounded-lg bg-mist object-cover max-sm:hidden" /> : null}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <Link to={`/admin/content/${episode.contentId}`} dir="auto" className="truncate font-bold text-primary hover:underline">
          {episode.title}
        </Link>
        <span className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Badge tone={CONTENT_STATUS_TONES[episode.status]}>{t(`common:enums.contentStatus.${episode.status}`)}</Badge>
          {episode.videoStatus === 'Processing' ? <Badge tone="amber">{t('series.episodes.videoProcessing')}</Badge> : null}
          {episode.videoStatus === 'Failed' ? <Badge tone="red">{t('media.video.statusFailed')}</Badge> : null}
          {episode.durationSeconds ? <bdi dir="ltr">{formatDuration(episode.durationSeconds)}</bdi> : null}
        </span>
      </span>
      {canManage ? (
        <span className="flex shrink-0 items-center gap-1">
          {seasons.length > 1 ? (
            <select
              aria-label={t('series.episodes.moveTo', { name: episode.title })}
              value={season.id}
              disabled={change.isPending}
              onChange={(event) => change.mutate({ kind: 'place', seriesId: series.id, contentId: episode.contentId, request: { seasonId: event.target.value } })}
              className="h-10 max-w-36 rounded-xl border border-line bg-surface px-2 text-sm font-semibold text-ink focus:border-primary focus:outline-none focus-visible:ring-3 focus-visible:ring-gold/40"
            >
              {seasons.map((item) => (
                <option key={item.id} value={item.id}>
                  {t('series.seasons.name', { number: item.number })}
                </option>
              ))}
            </select>
          ) : null}
          <IconButton label={t('series.episodes.moveUp', { name: episode.title })} disabled={index === 0 || change.isPending} onClick={() => move(-1)}>
            <ArrowUp aria-hidden="true" className="size-5" />
          </IconButton>
          <IconButton label={t('series.episodes.moveDown', { name: episode.title })} disabled={index === order.length - 1 || change.isPending} onClick={() => move(1)}>
            <ArrowDown aria-hidden="true" className="size-5" />
          </IconButton>
          <IconButton
            tone="danger"
            label={t('series.episodes.remove', { name: episode.title })}
            disabled={change.isPending}
            onClick={() => change.mutate({ kind: 'remove', seriesId: series.id, contentId: episode.contentId })}
          >
            <Unlink aria-hidden="true" className="size-5" />
          </IconButton>
        </span>
      ) : null}
    </li>
  );
}

/**
 * The seasons of a series and the episodes of each: add a season, take content of the library as an episode or
 * create a new one, put the episodes in order, move one to another season or take it out of the series. An episode
 * stays an item of the content library throughout; only its place in the series changes.
 */
export function SeasonsManager({ series, canManage }: { series: AdminSeries; canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const seasonChange = useSeasonChange();
  const seasons = series.seasons ?? [];
  const [draft, setDraft] = useState<SeasonDraft | null>(null);
  const [picking, setPicking] = useState<AdminSeason | null>(null);
  const [removing, setRemoving] = useState<AdminSeason | null>(null);
  const nextNumber = seasons.reduce((highest, season) => Math.max(highest, season.number), 0) + 1;
  // A dialog shows the season as it is now, not as it was when the dialog opened.
  const pickingNow = picking ? (seasons.find((season) => season.id === picking.id) ?? null) : null;

  return (
    <AdminCard
      title={t('series.seasons.heading')}
      action={
        canManage ? (
          <Button size="sm" variant="outline" icon={<Plus aria-hidden="true" className="size-4" />} onClick={() => setDraft({ seasonId: null, number: String(nextNumber), title: '' })}>
            {t('series.seasons.add')}
          </Button>
        ) : null
      }
    >
      <p className="text-base text-ink-muted">{t('series.seasons.hint')}</p>
      {seasons.length === 0 ? <p className="text-base font-semibold text-ink">{t('series.seasons.none')}</p> : null}
      <div className="flex flex-col gap-5">
        {seasons.map((season) => (
          <section key={season.id} aria-label={t('series.seasons.name', { number: season.number })} className="flex flex-col gap-3 rounded-2xl border border-line bg-mist/40 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 flex-1 text-lg font-bold text-primary">
                {t('series.seasons.name', { number: season.number })}
                {season.title ? (
                  <>
                    {' — '}
                    <bdi>{season.title}</bdi>
                  </>
                ) : null}
                <span className="ms-2 text-sm font-semibold text-ink-muted">{t('series.episodes.count', { formatted: format.number(season.episodes.length) })}</span>
              </h3>
              {canManage ? (
                <>
                  <IconButton label={t('series.seasons.editNamed', { number: season.number })} onClick={() => setDraft({ seasonId: season.id, number: String(season.number), title: season.title ?? '' })}>
                    <Pencil aria-hidden="true" className="size-5" />
                  </IconButton>
                  <IconButton
                    tone="danger"
                    label={t('series.seasons.removeNamed', { number: season.number })}
                    disabled={season.episodes.length > 0 || seasons.length === 1}
                    onClick={() => setRemoving(season)}
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </IconButton>
                </>
              ) : null}
            </div>

            {season.episodes.length === 0 ? (
              <p className="text-base text-ink-muted">{t('series.episodes.empty')}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {season.episodes.map((episode, index) => (
                  <EpisodeRow key={episode.contentId} series={series} season={season} episode={episode} index={index} canManage={canManage} />
                ))}
              </ol>
            )}

            {canManage ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" icon={<ListPlus aria-hidden="true" className="size-4" />} onClick={() => setPicking(season)}>
                  {t('series.episodes.addExisting')}
                </Button>
                <LinkButton
                  size="sm"
                  variant="outline"
                  to={`/admin/content/new?type=Video&series=${series.id}&season=${season.id}`}
                  icon={<FilePlus2 aria-hidden="true" className="size-4" />}
                >
                  {t('series.episodes.addNew')}
                </LinkButton>
              </div>
            ) : null}
          </section>
        ))}
      </div>

      {draft ? <SeasonDialog key={draft.seasonId ?? 'new'} series={series} draft={draft} onClose={() => setDraft(null)} /> : null}
      {pickingNow ? <EpisodePickerDialog series={series} season={pickingNow} onClose={() => setPicking(null)} /> : null}
      <ConfirmDialog
        open={removing !== null}
        title={t('common:confirm.deleteTitle')}
        body={removing ? t('series.seasons.removeBody', { number: removing.number }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={seasonChange.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) {
            seasonChange.mutate({ kind: 'remove', seriesId: series.id, seasonId: removing.id }, { onSettled: () => setRemoving(null) });
          }
        }}
      />
    </AdminCard>
  );
}
