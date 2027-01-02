import { ListPlus, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useSignInFirst } from '@/modules/favorites/hooks/useLibrary';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, CheckboxField, Dialog, DialogBody, DialogFooter, ErrorState, Spinner, TextField } from '@/shared/ui';

import { useCreatePlaylist, usePlaylistMembership, usePlaylistsFor } from '../hooks/useMember';
import { PLAYLIST_NAME_LENGTH } from '../types/member.types';

export interface PlaylistButtonProps {
  contentItemId: string;
  /** The name of the item, read to assistive technology together with the action. */
  name: string;
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * Opens the list of the member's playlists for one item: each can be ticked to hold the item, and a new playlist
 * can be made with the item in it. A visitor is sent to sign in first.
 */
export function PlaylistButton({ contentItemId, name, tone = 'light', className }: PlaylistButtonProps) {
  const { t } = useTranslation('common');
  const signInFirst = useSignInFirst();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={tone === 'dark' ? 'outlineLight' : 'outline'}
        aria-haspopup="dialog"
        aria-label={`${t('playlists.save')}: ${name}`}
        className={className}
        icon={<ListPlus aria-hidden="true" className="size-5" />}
        onClick={() => {
          if (!signInFirst()) {
            setOpen(true);
          }
        }}
      >
        {t('playlists.save')}
      </Button>
      <PlaylistDialog open={open} onClose={() => setOpen(false)} contentItemId={contentItemId} name={name} />
    </>
  );
}

function PlaylistDialog({ open, onClose, contentItemId, name }: { open: boolean; onClose: () => void; contentItemId: string; name: string }) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const formId = useId();
  const lists = usePlaylistsFor(contentItemId, open);
  const membership = usePlaylistMembership(contentItemId);
  const create = useCreatePlaylist();
  const [newName, setNewName] = useState('');
  const trimmed = newName.trim();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (trimmed && !create.isPending) {
      create.mutate({ name: trimmed, contentItemId }, { onSuccess: () => setNewName('') });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={t('playlists.save')} description={name} size="sm">
      <DialogBody className="flex flex-col gap-5">
        {lists.isError ? (
          <ErrorState error={lists.error} onRetry={() => void lists.refetch()} />
        ) : lists.isPending ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : lists.data.length === 0 ? (
          <p className="text-base text-ink-muted">{t('playlists.none')}</p>
        ) : (
          <ul aria-label={t('playlists.listLabel')} className="flex flex-col gap-1">
            {lists.data.map((list) => (
              <li key={list.id}>
                <CheckboxField
                  label={list.name}
                  description={t('playlists.itemCount', { formatted: format.number(list.itemCount) })}
                  checked={list.contains === true}
                  disabled={membership.isPending}
                  onChange={(event) => membership.mutate({ playlistId: list.id, add: event.target.checked })}
                />
              </li>
            ))}
          </ul>
        )}
        <form id={formId} onSubmit={submit} className="flex flex-col gap-3 border-t border-line pt-5">
          <TextField label={t('playlists.newName')} value={newName} maxLength={PLAYLIST_NAME_LENGTH} onChange={(event) => setNewName(event.target.value)} />
          <Button type="submit" variant="outline" disabled={!trimmed} loading={create.isPending} icon={<Plus aria-hidden="true" className="size-5" />} className="self-start">
            {t('playlists.createAndAdd')}
          </Button>
        </form>
      </DialogBody>
      <DialogFooter>
        <Link to="/account/playlists" className="me-auto text-base font-semibold text-primary underline-offset-4 hover:underline">
          {t('playlists.manage')}
        </Link>
        <Button variant="primary" onClick={onClose}>
          {t('actions.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
