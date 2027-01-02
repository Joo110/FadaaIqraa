import { ArrowDown, ArrowUp, ListVideo, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { ContentCard } from '@/modules/content/components/ContentCard';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, ConfirmDialog, Dialog, DialogBody, DialogFooter, EmptyState, IconButton, LinkButton, Pagination, TextField } from '@/shared/ui';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';

import { PlaylistCard } from '../components/PlaylistCard';
import { PLAYLIST_PAGE_SIZE, useCreatePlaylist, useDeletePlaylist, usePlaylist, usePlaylistItems, usePlaylists, useRenamePlaylist } from '../hooks/useMember';
import { PLAYLIST_NAME_LENGTH } from '../types/member.types';

interface NameDialogProps {
  open: boolean;
  title: string;
  initial: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

/** Asks for the name of a playlist: a new one, or the new name of an existing one. */
function NameDialog({ open, title, initial, submitLabel, pending, onSubmit, onClose }: NameDialogProps) {
  const { t } = useTranslation(['member', 'common']);
  const [name, setName] = useState(initial);
  const trimmed = name.trim();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (trimmed && !pending) {
      onSubmit(trimmed);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm">
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <TextField
            label={t('playlists.name')}
            hint={t('playlists.nameHint')}
            value={name}
            maxLength={PLAYLIST_NAME_LENGTH}
            required
            autoFocus
            onChange={(event) => setName(event.target.value)}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={!trimmed} loading={pending}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** The member's playlists, most recently changed first, and the way to start a new one. */
export function PlaylistsPage() {
  const { t } = useTranslation(['member', 'navigation', 'common']);
  const playlists = usePlaylists();
  const create = useCreatePlaylist();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <Seo title={t('playlists.title')} noIndex />
      <PageHero
        title={t('playlists.title')}
        subtitle={t('playlists.subtitle')}
        breadcrumbs={[
          { label: t('navigation:account.profile'), to: '/account' },
          { label: t('library.title'), to: '/account/library' },
          { label: t('playlists.title') },
        ]}
        actions={
          <Button variant="gold" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setCreating(true)}>
            {t('common:playlists.create')}
          </Button>
        }
      />
      <div className="container-page py-10 sm:py-14">
        <QueryState
          query={playlists}
          isEmpty={(data) => data.length === 0}
          empty={
            <EmptyState
              icon={<ListVideo aria-hidden="true" className="size-10" />}
              title={t('playlists.empty')}
              description={t('playlists.emptyHint')}
              action={
                <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setCreating(true)}>
                  {t('common:playlists.create')}
                </Button>
              }
            />
          }
        >
          {(data) => (
            <ul className={cardListClasses({ rail: false })}>
              {data.map((playlist) => (
                <li key={playlist.id} className={cardItemClasses({ rail: false })}>
                  <PlaylistCard playlist={playlist} />
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
      {creating ? (
        <NameDialog
          open
          title={t('common:playlists.create')}
          initial=""
          submitLabel={t('common:playlists.create')}
          pending={create.isPending}
          onClose={() => setCreating(false)}
          onSubmit={(name) =>
            create.mutate(
              { name },
              {
                onSuccess: (created) => {
                  setCreating(false);
                  navigate(`/account/playlists/${created.id}`);
                },
              },
            )
          }
        />
      ) : null}
    </>
  );
}

type PlaylistAction = 'rename' | 'delete' | null;

/** One playlist: its items in the member's order, each of which can be moved or taken out, and the list itself renamed or deleted. */
export function PlaylistPage() {
  const { t } = useTranslation(['member', 'navigation', 'common']);
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const format = useFormatters();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<PlaylistAction>(null);
  const playlist = usePlaylist(id, page);
  const rename = useRenamePlaylist(id);
  const remove = useDeletePlaylist();
  const items = usePlaylistItems(id);
  const busy = items.move.isPending || items.remove.isPending;
  const name = playlist.data?.name ?? t('playlists.title');
  const total = playlist.data?.items.totalCount ?? 0;
  const emptiedPage = playlist.data !== undefined && !playlist.isPlaceholderData && playlist.data.items.items.length === 0 && page > 1;

  // Taking the last item off a later page leaves that page empty; the page before it is shown instead.
  useEffect(() => {
    if (emptiedPage) {
      setPage((current) => Math.max(1, current - 1));
    }
  }, [emptiedPage]);

  return (
    <>
      <Seo title={name} noIndex />
      <PageHero
        title={name}
        subtitle={playlist.data ? t('common:playlists.itemCount', { formatted: format.number(total) }) : undefined}
        breadcrumbs={[
          { label: t('navigation:account.profile'), to: '/account' },
          { label: t('playlists.title'), to: '/account/playlists' },
          { label: name },
        ]}
        actions={
          playlist.data ? (
            <>
              <Button variant="outlineLight" icon={<Pencil aria-hidden="true" className="size-5" />} onClick={() => setAction('rename')}>
                {t('playlists.rename')}
              </Button>
              <Button variant="outlineLight" icon={<Trash2 aria-hidden="true" className="size-5" />} onClick={() => setAction('delete')}>
                {t('playlists.delete')}
              </Button>
            </>
          ) : undefined
        }
      />
      <div className="container-page py-10 sm:py-14">
        <QueryState
          query={playlist}
          detail
          isEmpty={(data) => data.items.items.length === 0}
          empty={
            <EmptyState
              icon={<ListVideo aria-hidden="true" className="size-10" />}
              title={t('playlists.noItems')}
              description={t('playlists.noItemsHint')}
              action={
                <LinkButton to="/discover" variant="primary">
                  {t('common:library.browse')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <>
              <ol className={cardListClasses({ rail: false })}>
                {data.items.items.map((item, index) => {
                  // The place of the item in the whole playlist, not only on this page: it is what the API moves by.
                  const position = (data.items.page - 1) * PLAYLIST_PAGE_SIZE + index + 1;

                  return (
                    <li key={item.id} className={cardItemClasses({ rail: false })}>
                      <div className="flex h-full flex-col gap-2">
                        <div className="min-h-0 flex-1">
                          <ContentCard item={item} />
                        </div>
                        <div className="flex items-center justify-between gap-2 px-1">
                          <span className="text-sm font-semibold text-ink-muted">{t('playlists.position', { formatted: format.number(position) })}</span>
                          <div className="flex items-center gap-1">
                            <IconButton
                              label={`${t('playlists.moveUp')}: ${item.title}`}
                              disabled={busy || position === 1}
                              onClick={() => items.move.mutate({ contentItemId: item.id, position: position - 1 })}
                            >
                              <ArrowUp aria-hidden="true" className="size-5" />
                            </IconButton>
                            <IconButton
                              label={`${t('playlists.moveDown')}: ${item.title}`}
                              disabled={busy || position === total}
                              onClick={() => items.move.mutate({ contentItemId: item.id, position: position + 1 })}
                            >
                              <ArrowDown aria-hidden="true" className="size-5" />
                            </IconButton>
                            <IconButton tone="danger" label={`${t('playlists.removeItem')}: ${item.title}`} disabled={busy} onClick={() => items.remove.mutate(item.id)}>
                              <X aria-hidden="true" className="size-5" />
                            </IconButton>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Pagination page={data.items.page} totalPages={data.items.totalPages} totalCount={data.items.totalCount} onPageChange={setPage} className="mt-10" />
            </>
          )}
        </QueryState>
      </div>
      {action === 'rename' && playlist.data ? (
        <NameDialog
          open
          title={t('playlists.rename')}
          initial={playlist.data.name}
          submitLabel={t('common:actions.save')}
          pending={rename.isPending}
          onClose={() => setAction(null)}
          onSubmit={(next) => rename.mutate(next, { onSuccess: () => setAction(null) })}
        />
      ) : null}
      <ConfirmDialog
        open={action === 'delete'}
        title={t('playlists.delete')}
        body={t('playlists.deleteBody', { name })}
        confirmLabel={t('playlists.delete')}
        loading={remove.isPending}
        onCancel={() => setAction(null)}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => navigate('/account/playlists', { replace: true }),
            onSettled: () => setAction(null),
          })
        }
      />
    </>
  );
}
