import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { QueryState } from '@/shared/components/QueryState';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, CheckboxField, Dialog, DialogBody, DialogFooter, EmptyState, Pagination, SelectField, Tabs, TextField } from '@/shared/ui';
import type { TabItem } from '@/shared/ui';

import type { ChatModerationEntry, ChatRestriction, ChatRestrictionKind, LiveComment, RestrictUserRequest } from './chat.types';
import { chatService } from './chatService';
import { chatKeys } from './useLiveChat';

/** The lengths a moderator can silence someone for, in minutes. */
const MUTE_MINUTES = [5, 15, 60, 1440, 10080] as const;
const REASON_LENGTH = 300;
const LOG_PAGE_SIZE = 20;

/** "15 minutes", "1 hour", "7 days", written by the browser in the language of the interface. */
export function durationLabel(minutes: number, locale: string): string {
  const [value, unit] = minutes % 1440 === 0 ? [minutes / 1440, 'day'] : minutes % 60 === 0 ? [minutes / 60, 'hour'] : [minutes, 'minute'];

  try {
    return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value);
  } catch {
    return String(minutes);
  }
}

export interface RestrictDialogProps {
  broadcastId: string;
  comment: LiveComment;
  onClose: () => void;
  onDone: () => void;
}

/** Silences the author of a comment for a while, or bars them from commenting, and can take their comments away. */
export function RestrictDialog({ broadcastId, comment, onClose, onDone }: RestrictDialogProps) {
  const { t } = useTranslation(['media', 'common']);
  const { locale } = useCurrentLanguage();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<ChatRestrictionKind>('Muted');
  const [minutes, setMinutes] = useState<number>(15);
  const [reason, setReason] = useState('');
  const [removeComments, setRemoveComments] = useState(false);

  const restrict = useApiMutation<ChatRestriction, RestrictUserRequest>({
    mutationFn: (request) => chatService.restrict(broadcastId, request),
    successMessage: t('chat.restricted', { name: comment.author.name }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.restrictions(broadcastId) });
      onDone();
      onClose();
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    restrict.mutate({ userId: comment.author.id, kind, minutes: kind === 'Muted' ? minutes : null, reason: reason.trim() || null, removeComments });
  };

  return (
    <Dialog open onClose={onClose} title={t('chat.restrictTitle', { name: comment.author.name })} size="sm">
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-5">
          <SelectField
            label={t('chat.restrictionKind')}
            value={kind}
            onChange={(event) => setKind(event.target.value === 'Banned' ? 'Banned' : 'Muted')}
            options={[
              { value: 'Muted', label: t('chat.kinds.Muted') },
              { value: 'Banned', label: t('chat.kinds.Banned') },
            ]}
          />
          {kind === 'Muted' ? (
            <SelectField
              label={t('chat.duration')}
              value={String(minutes)}
              onChange={(event) => setMinutes(Number(event.target.value))}
              options={MUTE_MINUTES.map((value) => ({ value: String(value), label: durationLabel(value, locale) }))}
            />
          ) : null}
          <TextField label={t('chat.reason')} value={reason} maxLength={REASON_LENGTH} onChange={(event) => setReason(event.target.value)} hint={t('chat.reasonHint')} />
          <CheckboxField label={t('chat.removeComments')} checked={removeComments} onChange={(event) => setRemoveComments(event.target.checked)} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="danger" loading={restrict.isPending}>
            {t('chat.restrict')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function Restrictions({ broadcastId, onChanged }: { broadcastId: string; onChanged: () => void }) {
  const { t } = useTranslation('media');
  const format = useFormatters();
  const queryClient = useQueryClient();
  const restrictions = useQuery({ queryKey: chatKeys.restrictions(broadcastId), queryFn: ({ signal }) => chatService.restrictions(broadcastId, signal) });

  const lift = useApiMutation<void, string>({
    mutationFn: (restrictionId) => chatService.lift(broadcastId, restrictionId),
    successMessage: t('chat.lifted'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.restrictions(broadcastId) });
      onChanged();
    },
  });

  return (
    <QueryState query={restrictions} isEmpty={(data) => data.length === 0} empty={<EmptyState title={t('chat.noRestrictions')} />}>
      {(data) => (
        <ul className="flex flex-col gap-3">
          {data.map((restriction) => (
            <li key={restriction.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                  <bdi>{restriction.userName}</bdi>
                  <Badge tone={restriction.kind === 'Banned' ? 'live' : 'gold'}>{t(`chat.kinds.${restriction.kind}`)}</Badge>
                  {restriction.broadcastId ? null : <Badge tone="neutral">{t('chat.everyBroadcast')}</Badge>}
                </p>
                <p className="text-sm text-ink-muted">
                  {restriction.expiresAt ? t('chat.until', { time: format.dateTime(restriction.expiresAt) }) : t('chat.noExpiry')}
                  {restriction.reason ? (
                    <>
                      {' · '}
                      <bdi>{restriction.reason}</bdi>
                    </>
                  ) : null}
                </p>
              </div>
              <Button variant="outline" size="sm" loading={lift.isPending && lift.variables === restriction.id} onClick={() => lift.mutate(restriction.id)}>
                {t('chat.lift')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}

function LogEntry({ entry }: { entry: ChatModerationEntry }) {
  const { t } = useTranslation('media');
  const format = useFormatters();

  return (
    <li className="flex flex-col gap-1 rounded-2xl border border-line p-4">
      <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
        {t(`chat.actions.${entry.action}`)}
        {entry.targetUserName ? <bdi className="font-semibold text-primary">{entry.targetUserName}</bdi> : null}
      </p>
      {entry.detail ? (
        <p dir="auto" className="break-words text-sm text-ink [overflow-wrap:anywhere]">
          {entry.detail}
        </p>
      ) : null}
      <p className="text-sm text-ink-muted">
        <bdi>{entry.moderatorName}</bdi>
        {' · '}
        <time dateTime={entry.createdAt}>{format.dateTime(entry.createdAt)}</time>
      </p>
    </li>
  );
}

function ModerationLog({ broadcastId }: { broadcastId: string }) {
  const { t } = useTranslation('media');
  const [page, setPage] = useState(1);
  const log = useQuery({
    queryKey: chatKeys.log(broadcastId, page),
    queryFn: ({ signal }) => chatService.moderationLog(broadcastId, { page, pageSize: LOG_PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  });

  return (
    <QueryState query={log} isEmpty={(data) => data.items.length === 0} empty={<EmptyState title={t('chat.noLog')} />}>
      {(data) => (
        <>
          <ul className="flex flex-col gap-3">
            {data.items.map((entry) => (
              <LogEntry key={entry.id} entry={entry} />
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-6" />
        </>
      )}
    </QueryState>
  );
}

type ModerationTab = 'restrictions' | 'log';

/** What the moderators did in this conversation, and who is silenced right now. */
export function ModerationDialog({ broadcastId, onClose, onChanged }: { broadcastId: string; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation('media');
  const [tab, setTab] = useState<ModerationTab>('restrictions');
  const tabs: TabItem<ModerationTab>[] = [
    { id: 'restrictions', label: t('chat.restrictionsTab') },
    { id: 'log', label: t('chat.logTab') },
  ];

  return (
    <Dialog open onClose={onClose} title={t('chat.moderation')} size="md">
      <DialogBody className="flex flex-col gap-5">
        <Tabs label={t('chat.moderation')} tabs={tabs} value={tab} onChange={setTab} />
        {tab === 'restrictions' ? <Restrictions broadcastId={broadcastId} onChanged={onChanged} /> : <ModerationLog broadcastId={broadcastId} />}
      </DialogBody>
    </Dialog>
  );
}
