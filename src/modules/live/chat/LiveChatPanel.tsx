import { ArrowDown, CornerDownLeft, EllipsisVertical, MessageCircle, MessageCircleOff, Pin, PinOff, Reply, Send, ShieldBan, Trash2, Users, WifiOff, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { loginPathFor, useSession } from '@/modules/authentication';
import { toApiError } from '@/shared/api';
import { SmartImage } from '@/shared/components/SmartImage';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, DropdownMenu, IconButton, Spinner } from '@/shared/ui';
import type { MenuItem } from '@/shared/ui';
import { useToast } from '@/shared/ui/Toast';
import { cn } from '@/shared/utils/cn';
import { initialsOf } from '@/shared/utils/format';

import type { ChatPhase, LiveChatState, LiveComment } from './chat.types';
import { ModerationDialog, RestrictDialog } from './ChatModeration';
import { chatService } from './chatService';
import { useLiveChat } from './useLiveChat';
import type { LiveChat } from './useLiveChat';

/** How close to the end the list must be for a new comment to pull it down. */
const STICK_TO_END_PX = 80;
const FIELD_ERROR_KEYS: Record<string, string> = {
  required: 'chat.errors.empty',
  too_long: 'chat.errors.tooLong',
  chat_links_not_allowed: 'chat.errors.links',
  chat_blocked_words: 'chat.errors.blockedWords',
  chat_reply_missing: 'chat.errors.replyMissing',
};

function Avatar({ name, url }: { name: string; url: string | null }) {
  const initials = initialsOf(name);

  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-mist text-sm font-bold text-primary">
      {url ? <SmartImage src={url} alt="" className="size-9" sizes="36px" fallback={<span>{initials}</span>} /> : initials}
    </span>
  );
}

interface CommentItemProps {
  comment: LiveComment;
  mine: boolean;
  state: LiveChatState | undefined;
  onReply: (comment: LiveComment) => void;
  onDelete: (comment: LiveComment) => void;
  onPin: (comment: LiveComment) => void;
  onRestrict: (comment: LiveComment) => void;
}

function CommentItem({ comment, mine, state, onReply, onDelete, onPin, onRestrict }: CommentItemProps) {
  const { t } = useTranslation(['media', 'common']);
  const format = useFormatters();
  const canModerate = state?.canModerate ?? false;
  const actions: MenuItem[] = [];

  if (state?.canComment) {
    actions.push({ key: 'reply', label: t('chat.reply'), icon: <Reply aria-hidden="true" className="size-4 rtl:-scale-x-100" />, onSelect: () => onReply(comment) });
  }

  if (canModerate) {
    actions.push({
      key: 'pin',
      label: t(comment.isPinned ? 'chat.unpin' : 'chat.pin'),
      icon: comment.isPinned ? <PinOff aria-hidden="true" className="size-4" /> : <Pin aria-hidden="true" className="size-4" />,
      onSelect: () => onPin(comment),
    });
  }

  if (canModerate && !mine) {
    actions.push({ key: 'restrict', label: t('chat.restrict'), icon: <ShieldBan aria-hidden="true" className="size-4" />, onSelect: () => onRestrict(comment) });
  }

  if (mine || canModerate) {
    actions.push({ key: 'delete', label: t('common:actions.delete'), tone: 'danger', icon: <Trash2 aria-hidden="true" className="size-4" />, onSelect: () => onDelete(comment) });
  }

  return (
    <li data-comment-id={comment.id} className={cn('group flex gap-3 rounded-xl px-2 py-2', comment.isPinned && 'bg-gold/10', mine && 'bg-mist/60')}>
      <Avatar name={comment.author.name} url={comment.author.avatarUrl} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <bdi className="font-bold text-primary">{comment.author.name}</bdi>
          <time dateTime={comment.createdAt} title={format.dateTime(comment.createdAt)} className="text-xs text-ink-muted">
            {format.time(comment.createdAt)}
          </time>
          {comment.isPinned ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold-strong">
              <Pin aria-hidden="true" className="size-3" />
              {t('chat.pinned')}
            </span>
          ) : null}
        </p>
        {comment.replyTo ? (
          <blockquote className="border-s-2 border-gold/60 ps-2 text-sm text-ink-muted">
            <span className="sr-only">{t('chat.inReplyTo')} </span>
            {comment.replyTo.isDeleted ? (
              <span className="italic">{t('chat.deletedComment')}</span>
            ) : (
              <>
                <bdi className="font-semibold">{comment.replyTo.authorName}</bdi>
                {': '}
                <bdi className="line-clamp-2 break-words">{comment.replyTo.excerpt}</bdi>
              </>
            )}
          </blockquote>
        ) : null}
        <p dir="auto" className="whitespace-pre-wrap break-words text-base text-ink [overflow-wrap:anywhere]">
          {comment.body}
        </p>
      </div>
      {actions.length > 0 ? (
        <DropdownMenu
          label={t('chat.commentActions', { name: comment.author.name })}
          items={actions}
          triggerClassName="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-mist hover:text-primary"
          trigger={<EllipsisVertical aria-hidden="true" className="size-5" />}
        />
      ) : null}
    </li>
  );
}

interface ComposerProps {
  broadcastId: string;
  state: LiveChatState;
  replyingTo: LiveComment | null;
  onCancelReply: () => void;
  onSent: (comment: LiveComment) => void;
  onRefused: () => void;
}

function Composer({ broadcastId, state, replyingTo, onCancelReply, onSent, onRefused }: ComposerProps) {
  const { t } = useTranslation(['media', 'common']);
  const describe = useErrorMessage();
  const format = useFormatters();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const remaining = state.maxLength - text.length;

  useEffect(() => {
    if (replyingTo) {
      field.current?.focus();
    }
  }, [replyingTo]);

  const send = () => {
    const body = text.trim();

    if (!body || sending) {
      return;
    }

    setSending(true);
    setError(null);
    chatService
      .post(broadcastId, { body, replyToId: replyingTo?.id ?? null })
      .then((comment) => {
        setText('');
        onCancelReply();
        onSent(comment);
      })
      .catch((failure: unknown) => {
        const apiError = toApiError(failure);
        const codes = Object.values(apiError.fieldErrorCodes).flat();
        const key = codes.map((code) => FIELD_ERROR_KEYS[code]).find(Boolean);

        setError(key ? t(key as 'chat.errors.empty', { max: format.number(state.maxLength) }) : describe(failure).message);

        if (apiError.code === 'chat_closed' || apiError.code === 'chat_restricted') {
          onRefused();
        }
      })
      .finally(() => {
        setSending(false);
        field.current?.focus();
      });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, as in every chat; Shift+Enter starts a new line. A text still being composed (as with Japanese
    // or Chinese input) is left to its input method.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 border-t border-line p-3">
      {replyingTo ? (
        <p className="flex items-center gap-2 rounded-lg bg-mist px-3 py-1.5 text-sm text-ink">
          <CornerDownLeft aria-hidden="true" className="size-4 shrink-0 text-primary rtl:-scale-x-100" />
          <span className="min-w-0 flex-1 truncate">
            {t('chat.replyingTo')} <bdi className="font-semibold">{replyingTo.author.name}</bdi>
          </span>
          <IconButton label={t('chat.cancelReply')} onClick={onCancelReply} className="size-7">
            <X aria-hidden="true" className="size-4" />
          </IconButton>
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <label className="sr-only" htmlFor={`chat-field-${broadcastId}`}>
          {t('chat.placeholder')}
        </label>
        <textarea
          id={`chat-field-${broadcastId}`}
          ref={field}
          dir="auto"
          rows={2}
          value={text}
          maxLength={state.maxLength}
          placeholder={t('chat.placeholder')}
          enterKeyHint="send"
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `chat-error-${broadcastId}` : undefined}
          className="min-h-11 flex-1 resize-none rounded-2xl border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-primary"
        />
        <Button type="submit" variant="primary" loading={sending} disabled={!text.trim()} aria-label={t('common:actions.send')} className="size-11 shrink-0 px-0">
          {sending ? null : <Send aria-hidden="true" className="size-5 rtl:-scale-x-100" />}
        </Button>
      </div>
      <div className="flex items-start justify-between gap-3 text-xs">
        <p id={`chat-error-${broadcastId}`} role="alert" className="font-semibold text-danger">
          {error}
        </p>
        {remaining <= 100 ? (
          <p className={cn('shrink-0 text-ink-muted', remaining <= 0 && 'font-bold text-danger')} aria-live="off">
            {format.number(remaining)}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** What stands where the comment field would be, when the visitor cannot write: who they must be, or why not. */
function ComposerNotice({ state, signedIn, phase }: { state: LiveChatState; signedIn: boolean; phase: ChatPhase }) {
  const { t } = useTranslation('media');
  const format = useFormatters();
  const location = useLocation();

  let message: string;

  if (!state.enabled) {
    message = t('chat.disabled');
  } else if (phase === 'upcoming') {
    message = t('chat.notStarted');
  } else if (phase === 'ended') {
    message = t('chat.ended');
  } else if (!state.isOpen) {
    // On air by the page, not yet by the API: a matter of seconds, after which the field appears.
    message = t('chat.cannotComment');
  } else if (state.restriction) {
    const until = state.restriction.expiresAt ? format.dateTime(state.restriction.expiresAt) : null;

    message = state.restriction.kind === 'Banned' ? t('chat.banned') : until ? t('chat.mutedUntil', { time: until }) : t('chat.muted');
  } else if (!signedIn) {
    return (
      <p className="border-t border-line p-4 text-center text-base text-ink">
        <Link to={loginPathFor(location.pathname, location.search)} className="font-bold text-primary underline-offset-4 hover:underline">
          {t('chat.signIn')}
        </Link>{' '}
        {t('chat.signInToComment')}
      </p>
    );
  } else {
    message = t('chat.cannotComment');
  }

  return (
    <p role="status" className="flex flex-col gap-1 border-t border-line p-4 text-center text-base text-ink-muted">
      {message}
      {state.restriction?.reason ? (
        <span className="text-sm">
          {t('chat.reason')}: <bdi>{state.restriction.reason}</bdi>
        </span>
      ) : null}
    </p>
  );
}

function PinnedComment({ comment, canModerate, onUnpin }: { comment: LiveComment; canModerate: boolean; onUnpin: () => void }) {
  const { t } = useTranslation('media');

  return (
    <div className="flex items-start gap-2 border-b border-gold/40 bg-gold/10 px-4 py-2.5">
      <Pin aria-hidden="true" className="mt-1 size-4 shrink-0 text-gold-strong" />
      <p className="min-w-0 flex-1 text-sm text-ink">
        <span className="sr-only">{t('chat.pinned')}: </span>
        <bdi className="font-bold text-primary">{comment.author.name}</bdi>
        {': '}
        <bdi dir="auto" className="break-words [overflow-wrap:anywhere]">
          {comment.body}
        </bdi>
      </p>
      {canModerate ? (
        <IconButton label={t('chat.unpin')} onClick={onUnpin} className="size-7">
          <PinOff aria-hidden="true" className="size-4" />
        </IconButton>
      ) : null}
    </div>
  );
}

function useStickToEnd(chat: LiveChat) {
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [unseen, setUnseen] = useState(0);
  const last = chat.comments.items.at(-1)?.id;
  const first = chat.comments.items[0]?.id;
  const previous = useRef<{ first: string | undefined; last: string | undefined; height: number }>({ first: undefined, last: undefined, height: 0 });

  // Runs before the browser paints, so the list neither jumps when older comments are put in above nor lags a
  // frame behind when a new one arrives below.
  useLayoutEffect(() => {
    const element = list.current;

    if (!element) {
      return;
    }

    const before = previous.current;

    if (before.last !== last) {
      if (atEnd.current || before.last === undefined) {
        element.scrollTop = element.scrollHeight;
        setUnseen(0);
      } else {
        setUnseen((count) => count + 1);
      }
    } else if (before.first !== first && before.first !== undefined) {
      // Older comments were added above: keep the comment the reader was looking at where it was.
      element.scrollTop += element.scrollHeight - before.height;
    }

    previous.current = { first, last, height: element.scrollHeight };
  }, [first, last]);

  const onScroll = () => {
    const element = list.current;

    if (!element) {
      return;
    }

    atEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight <= STICK_TO_END_PX;

    if (atEnd.current) {
      setUnseen(0);
    }
  };

  const toEnd = () => {
    const element = list.current;

    if (element) {
      element.scrollTop = element.scrollHeight;
      atEnd.current = true;
      setUnseen(0);
    }
  };

  return { list, onScroll, unseen, toEnd };
}

export interface LiveChatPanelProps {
  broadcastId: string;
  /** Before, during or after the broadcast. Comments are written, pushed and counted only during it. */
  phase: ChatPhase;
  className?: string;
}

/** The conversation of a broadcast: beside the picture on a wide screen, under it on a narrow one. */
export function LiveChatPanel({ broadcastId, phase, className }: LiveChatPanelProps) {
  const { t } = useTranslation(['media', 'common']);
  const format = useFormatters();
  const toast = useToast();
  const { status: sessionStatus, user } = useSession();
  const live = phase === 'live';
  const chat = useLiveChat(broadcastId, live);
  const { list, onScroll, unseen, toEnd } = useStickToEnd(chat);
  const [replyingTo, setReplyingTo] = useState<LiveComment | null>(null);
  const [restricting, setRestricting] = useState<LiveComment | null>(null);
  const [moderating, setModerating] = useState(false);
  const state = chat.state;
  const canModerate = state?.canModerate ?? false;

  const fail = (error: unknown) => toast.apiError(toApiError(error));

  const remove = (comment: LiveComment) => {
    chatService
      .remove(broadcastId, comment.id)
      .then(() => chat.removeLocally(comment.id))
      .catch(fail);
  };

  const togglePin = (comment: LiveComment) => {
    (comment.isPinned ? chatService.unpin(broadcastId, comment.id) : chatService.pin(broadcastId, comment.id)).then(() => chat.refresh()).catch(fail);
  };

  const setEnabled = (enabled: boolean) => {
    chatService
      .setEnabled(broadcastId, enabled)
      .then(() => {
        toast.success(t(enabled ? 'chat.enabledNow' : 'chat.disabledNow'));
        chat.refresh();
      })
      .catch(fail);
  };

  const moderatorItems: MenuItem[] = canModerate
    ? [
        state?.enabled
          ? { key: 'disable', label: t('chat.disable'), icon: <MessageCircleOff aria-hidden="true" className="size-4" />, onSelect: () => setEnabled(false) }
          : { key: 'enable', label: t('chat.enable'), icon: <MessageCircle aria-hidden="true" className="size-4" />, onSelect: () => setEnabled(true) },
        { key: 'moderation', label: t('chat.moderation'), icon: <ShieldBan aria-hidden="true" className="size-4" />, onSelect: () => setModerating(true) },
      ]
    : [];

  return (
    <section
      aria-label={t('chat.title')}
      className={cn('flex min-h-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card', className)}
    >
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <MessageCircle aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-primary">{t('chat.title')}</h2>
        {live && chat.status !== 'connected' && chat.comments.loaded ? (
          <span role="status" title={t('chat.reconnecting')} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
            <WifiOff aria-hidden="true" className="size-4" />
            <span className="sr-only sm:not-sr-only">{t('chat.reconnecting')}</span>
          </span>
        ) : null}
        {live ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-muted" aria-live="polite">
            <Users aria-hidden="true" className="size-4" />
            <span className="sr-only">{t('chat.participants')}: </span>
            {format.number(chat.participants)}
          </span>
        ) : null}
        {moderatorItems.length > 0 ? (
          <DropdownMenu
            label={t('chat.moderatorMenu')}
            items={moderatorItems}
            triggerClassName="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-mist hover:text-primary"
            trigger={<EllipsisVertical aria-hidden="true" className="size-5" />}
          />
        ) : null}
      </header>

      {chat.pinned ? <PinnedComment comment={chat.pinned} canModerate={canModerate} onUnpin={() => chat.pinned && togglePin({ ...chat.pinned, isPinned: true })} /> : null}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={list} onScroll={onScroll} tabIndex={0} role="log" aria-label={t('chat.comments')} aria-live="polite" aria-relevant="additions" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
          {chat.comments.hasMore ? (
            <div className="flex justify-center py-2">
              <Button variant="ghost" size="sm" loading={chat.loadingOlder} onClick={chat.loadOlder}>
                {t('chat.loadOlder')}
              </Button>
            </div>
          ) : null}
          {!chat.comments.loaded ? (
            <div className="flex h-full items-center justify-center py-10">
              <Spinner />
            </div>
          ) : chat.comments.items.length === 0 ? (
            // Before the broadcast the notice under the list says when comments open; nothing needs saying here.
            phase === 'upcoming' ? null : (
              <p className="px-4 py-10 text-center text-base text-ink-muted">{live && state?.isOpen ? t('chat.empty') : t('chat.emptyClosed')}</p>
            )
          ) : (
            <ul className="flex flex-col gap-1">
              {chat.comments.items.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  mine={comment.author.id === user?.id}
                  state={state}
                  onReply={setReplyingTo}
                  onDelete={remove}
                  onPin={togglePin}
                  onRestrict={setRestricting}
                />
              ))}
            </ul>
          )}
        </div>
        {unseen > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <Button variant="gold" size="sm" onClick={toEnd} className="pointer-events-auto shadow-raised" icon={<ArrowDown aria-hidden="true" className="size-4" />}>
              {t('chat.newComments')}
            </Button>
          </div>
        ) : null}
      </div>

      {state ? (
        live && state.canComment ? (
          <Composer
            broadcastId={broadcastId}
            state={state}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
            onSent={(comment) => {
              chat.addOwn(comment);
              toEnd();
            }}
            onRefused={chat.refresh}
          />
        ) : (
          <ComposerNotice state={state} signedIn={sessionStatus === 'authenticated'} phase={phase} />
        )
      ) : chat.stateFailed ? (
        <p role="alert" className="border-t border-line p-4 text-center text-base text-ink-muted">
          {t('chat.unavailable')}
        </p>
      ) : null}

      {restricting ? <RestrictDialog broadcastId={broadcastId} comment={restricting} onClose={() => setRestricting(null)} onDone={chat.refresh} /> : null}
      {moderating ? <ModerationDialog broadcastId={broadcastId} onClose={() => setModerating(false)} onChanged={chat.refresh} /> : null}
    </section>
  );
}
