import { ArrowLeft, BadgeCheck, CircleAlert, CircleSlash, ExternalLink, History, Info, MessageSquarePlus, Pencil, SearchX, Send, Sparkles, Square, Trash2, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { loginPathFor } from '@/modules/authentication';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, ConfirmDialog, IconButton, Spinner } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { isHttpUrl } from '@/shared/utils/url';

import { AnswerText } from './AnswerText';
import type { AnswerStatus, AssistantConversation, AssistantLink, AssistantSource, ChatMessage } from './assistant.types';
import type { Assistant } from './useAssistant';

const STATUS_STYLES: Record<AnswerStatus, { icon: LucideIcon; className: string }> = {
  Grounded: { icon: BadgeCheck, className: 'bg-mist text-primary' },
  NoSource: { icon: SearchX, className: 'bg-warning-soft text-warning' },
  General: { icon: Info, className: 'bg-mist/70 text-ink-muted' },
  Declined: { icon: CircleSlash, className: 'bg-warning-soft text-warning' },
  Failed: { icon: CircleAlert, className: 'bg-danger-soft text-danger' },
  Interrupted: { icon: Square, className: 'bg-mist/70 text-ink-muted' },
};

const SUGGESTIONS = ['one', 'two', 'three', 'four'] as const;
const CONTENT_TYPES: readonly string[] = ['Video', 'Audio', 'LiveBroadcast', 'Article', 'Book', 'Documentary', 'Lesson', 'Event'];
const LINK_TYPES: readonly string[] = ['Station', 'Podcast', 'Episode', 'Course'];

function isInternalPath(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//');
}

function SourceList({ sources, messageId }: { sources: AssistantSource[]; messageId: string }) {
  const { t } = useTranslation('common');

  if (sources.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-2">
      <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t('assistant.sources')}</p>
      <ol className="flex flex-col gap-1.5 text-sm">
        {sources.map((source) => {
          const label = (
            <>
              <bdi className="font-semibold">{source.title}</bdi>
              {source.author ? (
                <>
                  {' · '}
                  <bdi>{source.author}</bdi>
                </>
              ) : null}
              {source.heading ? (
                <>
                  {' · '}
                  <bdi>{source.heading}</bdi>
                </>
              ) : null}
            </>
          );

          return (
            <li key={source.index} id={`${messageId}-source-${source.index}`} tabIndex={-1} className="flex items-start gap-2 rounded-lg px-1 py-0.5 text-ink focus:bg-gold/15">
              <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-gold/25 px-1 text-xs font-bold text-primary">{source.index}</span>
              <span className="min-w-0 flex-1">
                {source.url && isInternalPath(source.url) ? (
                  <Link to={source.url} className="text-primary underline-offset-2 hover:underline">
                    {label}
                  </Link>
                ) : source.url && isHttpUrl(source.url) ? (
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
                    {label}
                    <ExternalLink aria-hidden="true" className="ms-1 inline size-3.5" />
                    <span className="sr-only">{t('a11y.externalLink')}</span>
                  </a>
                ) : (
                  label
                )}
                {source.kind === 'PublishedAnswer' ? <span className="ms-1 text-xs text-ink-muted">({t('assistant.publishedAnswer')})</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function RelatedLinks({ links }: { links: AssistantLink[] }) {
  const { t } = useTranslation('common');
  const usable = links.filter((link) => isInternalPath(link.url));

  if (usable.length === 0) {
    return null;
  }

  const typeLabel = (type: string) =>
    CONTENT_TYPES.includes(type) ? t(`enums.contentType.${type as 'Video'}`) : LINK_TYPES.includes(type) ? t(`assistant.linkTypes.${type as 'Station'}`) : null;

  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-2">
      <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t('assistant.related')}</p>
      <ul className="flex flex-col gap-1.5">
        {usable.map((link) => (
          <li key={`${link.type}:${link.url}`}>
            <Link to={link.url} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm hover:border-primary">
              <span className="min-w-0 flex-1">
                <bdi className="line-clamp-1 font-semibold text-primary">{link.title}</bdi>
                {link.summary ? <bdi className="line-clamp-1 text-ink-muted">{link.summary}</bdi> : null}
              </span>
              {typeLabel(link.type) ? <span className="shrink-0 rounded-full bg-mist px-2 py-0.5 text-xs font-semibold text-primary">{typeLabel(link.type)}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Answer({ message }: { message: ChatMessage }) {
  const { t } = useTranslation('common');
  const style = message.status ? STATUS_STYLES[message.status] : null;
  const StatusIcon = style?.icon;

  const toSource = (index: number) => document.getElementById(`${message.id}-source-${index}`)?.focus();

  return (
    <article aria-label={t('assistant.answer')} aria-busy={message.pending} className="flex max-w-full flex-col gap-2 self-start rounded-2xl rounded-ss-sm border border-line bg-surface p-3 text-ink shadow-card">
      {message.status && style && StatusIcon ? (
        <p data-status={message.status} className={cn('inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-bold', style.className)}>
          <StatusIcon aria-hidden="true" className="size-3.5" />
          {t(`assistant.status.${message.status}`)}
        </p>
      ) : null}
      {message.content ? <AnswerText text={message.content} sourceIndexes={message.sources.map((source) => source.index)} onSource={toSource} /> : null}
      {message.pending ? (
        <p role="status" className="inline-flex items-center gap-2 text-sm text-ink-muted">
          <Spinner className="size-4" />
          {message.content ? t('assistant.writing') : t('assistant.searching')}
        </p>
      ) : null}
      {message.error ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {message.error}
        </p>
      ) : null}
      {/* The sources are shown with the finished answer only: until then it is not known which of them it used. */}
      {message.pending ? null : <SourceList sources={message.sources} messageId={message.id} />}
      {message.pending ? null : <RelatedLinks links={message.links} />}
    </article>
  );
}

function Conversations({ assistant, onBack }: { assistant: Assistant; onBack: () => void }) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const [renaming, setRenaming] = useState<AssistantConversation | null>(null);
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<AssistantConversation | 'all' | null>(null);

  const submitRename = (event: FormEvent) => {
    event.preventDefault();

    if (renaming && name.trim()) {
      assistant.rename(renaming.id, name.trim());
    }

    setRenaming(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <Button variant="ghost" size="sm" onClick={onBack} icon={<ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />}>
          {t('actions.back')}
        </Button>
        {assistant.conversations.length > 0 ? (
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => setDeleting('all')}>
            {t('assistant.deleteAll')}
          </Button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {assistant.conversationsLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : assistant.conversations.length === 0 ? (
          <p className="py-8 text-center text-base text-ink-muted">{t('assistant.noConversations')}</p>
        ) : (
          <ul aria-label={t('assistant.history')} className="flex flex-col gap-2">
            {assistant.conversations.map((conversation) => (
              <li key={conversation.id} className={cn('flex items-center gap-1 rounded-xl border p-1', conversation.id === assistant.conversationId ? 'border-gold bg-gold/10' : 'border-line')}>
                {renaming?.id === conversation.id ? (
                  <form onSubmit={submitRename} className="flex min-w-0 flex-1 items-center gap-2 p-1">
                    <input
                      autoFocus
                      aria-label={t('assistant.renameLabel')}
                      value={name}
                      maxLength={120}
                      onChange={(event) => setName(event.target.value)}
                      onKeyDown={(event) => event.key === 'Escape' && setRenaming(null)}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 text-base text-ink focus:border-primary"
                    />
                    <Button type="submit" size="sm" variant="primary">
                      {t('actions.save')}
                    </Button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        assistant.open(conversation.id);
                        onBack();
                      }}
                      className="flex min-w-0 flex-1 flex-col items-start rounded-lg px-2 py-1.5 text-start hover:bg-mist"
                    >
                      <bdi className="line-clamp-1 w-full font-semibold text-ink">{conversation.title || t('assistant.untitled')}</bdi>
                      <span className="text-xs text-ink-muted">{format.dateTime(conversation.updatedAt)}</span>
                    </button>
                    <IconButton
                      label={`${t('assistant.rename')}: ${conversation.title}`}
                      className="size-9"
                      onClick={() => {
                        setName(conversation.title);
                        setRenaming(conversation);
                      }}
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                    </IconButton>
                    <IconButton label={`${t('actions.delete')}: ${conversation.title}`} tone="danger" className="size-9" onClick={() => setDeleting(conversation)}>
                      <Trash2 aria-hidden="true" className="size-4" />
                    </IconButton>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title={t(deleting === 'all' ? 'assistant.deleteAllTitle' : 'assistant.deleteTitle')}
        body={t('assistant.deleteBody')}
        confirmLabel={t('actions.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting === 'all') {
            assistant.removeAll();
          } else if (deleting) {
            assistant.remove(deleting.id);
          }

          setDeleting(null);
        }}
      />
    </div>
  );
}

export interface AssistantWindowProps {
  assistant: Assistant;
  onClose: () => void;
}

/** The chat window: a card above the button on a wide screen, the whole screen on a phone. */
export function AssistantWindow({ assistant, onClose }: AssistantWindowProps) {
  const { t } = useTranslation(['common', 'navigation']);
  const format = useFormatters();
  const location = useLocation();
  const [text, setText] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { status, messages } = assistant;
  const signedIn = status?.signedIn ?? false;
  const mayAsk = Boolean(status?.enabled && (signedIn || status.guestsAllowed));
  const exhausted = mayAsk && (status?.remaining ?? 0) <= 0;
  const maxLength = status?.maxQuestionLength ?? 2000;
  const last = messages.at(-1);

  useEffect(() => {
    field.current?.focus();
  }, [showHistory]);

  // The newest text stays in view while an answer grows.
  useLayoutEffect(() => {
    const element = list.current;

    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages.length, last?.content, last?.pending]);

  const submit = (question: string) => {
    if (!question.trim() || assistant.busy || !mayAsk || exhausted) {
      return;
    }

    assistant.send(question);
    setText('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit(text);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={t('assistant.title')}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-[90] flex flex-col bg-canvas sm:inset-auto sm:bottom-24 sm:end-5 sm:h-[min(42rem,calc(100dvh-8rem))] sm:w-[26rem] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-gold/50 sm:shadow-raised"
    >
      <header className="flex items-center gap-2 bg-deep px-4 py-3 text-white">
        <Sparkles aria-hidden="true" className="size-5 shrink-0 text-gold" />
        <h2 className="min-w-0 flex-1 truncate text-lg font-bold">
          <bdi>{assistant.title ?? t('assistant.title')}</bdi>
        </h2>
        {signedIn ? (
          <IconButton tone="dark" label={t('assistant.history')} aria-pressed={showHistory} onClick={() => setShowHistory((value) => !value)}>
            <History aria-hidden="true" className="size-5" />
          </IconButton>
        ) : null}
        <IconButton
          tone="dark"
          label={t('assistant.newChat')}
          onClick={() => {
            assistant.startNew();
            setShowHistory(false);
          }}
        >
          <MessageSquarePlus aria-hidden="true" className="size-5" />
        </IconButton>
        <IconButton tone="dark" label={t('assistant.close')} onClick={onClose}>
          <X aria-hidden="true" className="size-5" />
        </IconButton>
      </header>

      {showHistory ? (
        <Conversations assistant={assistant} onBack={() => setShowHistory(false)} />
      ) : (
        <>
          <div ref={list} role="log" aria-label={t('assistant.conversation')} aria-live="polite" tabIndex={0} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-mist/40 p-3">
            {assistant.loadingConversation ? (
              <div className="flex flex-1 items-center justify-center">
                <Spinner />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-1 flex-col justify-center gap-4 px-2 py-4">
                <div className="flex flex-col gap-1 text-center">
                  <p className="text-xl font-bold text-primary">{t('assistant.welcomeTitle')}</p>
                  <p className="text-base text-ink-muted">{t('assistant.welcomeBody')}</p>
                </div>
                {mayAsk && !exhausted ? (
                  <ul aria-label={t('assistant.suggested')} className="flex flex-col gap-2">
                    {SUGGESTIONS.map((key) => (
                      <li key={key}>
                        <button
                          type="button"
                          onClick={() => submit(t(`assistant.suggestions.${key}`))}
                          className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-start text-base font-semibold text-primary hover:border-primary"
                        >
                          {t(`assistant.suggestions.${key}`)}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              messages.map((message) =>
                message.role === 'User' ? (
                  <p key={message.id} dir="auto" className="max-w-[85%] self-end whitespace-pre-wrap break-words rounded-2xl rounded-ee-sm bg-primary px-3.5 py-2 text-base text-white [overflow-wrap:anywhere]">
                    <span className="sr-only">{t('assistant.you')}: </span>
                    {message.content}
                  </p>
                ) : (
                  <Answer key={message.id} message={message} />
                ),
              )
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line bg-surface p-3">
            {!status?.enabled ? (
              <p role="status" className="text-center text-base text-ink-muted">
                {t('errors.assistant_disabled')}
              </p>
            ) : !mayAsk ? (
              <p className="text-center text-base text-ink">
                <Link to={loginPathFor(location.pathname, location.search)} className="font-bold text-primary underline-offset-4 hover:underline">
                  {t('assistant.signIn')}
                </Link>{' '}
                {t('assistant.signInToAsk')}
              </p>
            ) : exhausted ? (
              <p role="status" className="text-center text-base font-semibold text-ink">
                {t('errors.assistant_daily_limit')}
              </p>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  submit(text);
                }}
                className="flex items-end gap-2"
              >
                <label htmlFor="assistant-question" className="sr-only">
                  {t('assistant.placeholder')}
                </label>
                <textarea
                  id="assistant-question"
                  ref={field}
                  dir="auto"
                  rows={2}
                  value={text}
                  maxLength={maxLength}
                  placeholder={t('assistant.placeholder')}
                  enterKeyHint="send"
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={onKeyDown}
                  className="min-h-11 flex-1 resize-none rounded-2xl border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-primary"
                />
                {assistant.busy ? (
                  <Button type="button" variant="outline" onClick={assistant.stop} aria-label={t('assistant.stop')} className="size-11 shrink-0 px-0">
                    <Square aria-hidden="true" className="size-4 fill-current" />
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" disabled={!text.trim()} aria-label={t('actions.send')} className="size-11 shrink-0 px-0">
                    <Send aria-hidden="true" className="size-5 rtl:-scale-x-100" />
                  </Button>
                )}
              </form>
            )}
            {mayAsk && !exhausted && status && status.remaining <= 5 ? (
              <p className="text-xs text-ink-muted">{t('assistant.remaining', { formatted: format.number(status.remaining) })}</p>
            ) : null}
            {mayAsk && !signedIn ? (
              <p className="text-xs text-ink-muted">
                {t('assistant.guestNotice')}{' '}
                <Link to={loginPathFor(location.pathname, location.search)} className="font-bold text-primary hover:underline">
                  {t('assistant.signIn')}
                </Link>
              </p>
            ) : null}
            <p className="text-xs text-ink-muted">
              {t('assistant.disclaimer')}{' '}
              <Link to="/questions/ask" className="font-bold text-primary hover:underline">
                {t('navigation:main.questions')}
              </Link>
            </p>
          </div>
        </>
      )}
    </div>
  );
}
