import { Archive, ArchiveRestore, BadgeCheck, CircleCheck, ExternalLink, ListVideo, MessageSquareWarning, Send, Star, StarOff, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, LinkButton } from '@/shared/ui';

import { availableContentActions, CONTENT_STATUS_TONES } from '../constants/workflow';
import { useContentAction, useContentFeatured, useContentHistory, useDeleteContent, useEditorialSummary } from '../hooks/useAdminContent';
import type { AdminContent, ContentWorkflowAction } from '../types/content.types';

import { ReviewNoteDialog } from './ReviewNoteDialog';

const ACTION_ICONS: Record<ContentWorkflowAction, ReactNode> = {
  submit: <Send aria-hidden="true" className="size-4 rtl:-scale-x-100" />,
  approve: <BadgeCheck aria-hidden="true" className="size-4" />,
  requestChanges: <MessageSquareWarning aria-hidden="true" className="size-4" />,
  return: <Undo2 aria-hidden="true" className="size-4 rtl:-scale-x-100" />,
  publish: <CircleCheck aria-hidden="true" className="size-4" />,
  unpublish: <Undo2 aria-hidden="true" className="size-4 rtl:-scale-x-100" />,
  archive: <Archive aria-hidden="true" className="size-4" />,
  restore: <ArchiveRestore aria-hidden="true" className="size-4" />,
};

export function ContentWorkflowPanel({ content }: { content: AdminContent }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const runAction = useContentAction();
  const featured = useContentFeatured();
  const remove = useDeleteContent();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reviewing, setReviewing] = useState<'approve' | 'requestChanges' | null>(null);
  const actions = availableContentActions(content.status, permissions.has);
  const canPublish = permissions.has(PERMISSIONS.contentPublish);
  const canManage = permissions.has(PERMISSIONS.contentManage);
  const editorial = useEditorialSummary();
  // Where approval is required, only a reviewer may publish an item that no reviewer has approved yet.
  const waitsForApproval =
    editorial.data?.requireApproval === true && content.status !== 'Approved' && content.status !== 'Published' && !permissions.has(PERMISSIONS.contentReview);
  const missing = t('common:state.notProvided');
  // A video that is still being converted, or whose conversion failed, cannot be shown to visitors yet.
  const videoState = content.video?.status ?? null;
  const videoBlocksPublishing = videoState === 'Processing' || videoState === 'Failed';

  return (
    <AdminCard title={t('content.workflowTitle')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={CONTENT_STATUS_TONES[content.status]}>{t(`common:enums.contentStatus.${content.status}`)}</Badge>
        {content.isFeatured ? (
          <Badge tone="gold" icon={<Star aria-hidden="true" className="size-3.5" />}>
            {t('common:fields.featured')}
          </Badge>
        ) : null}
        {videoState === 'Processing' ? <Badge tone="amber">{t('content.videoProcessing', { percent: format.number(content.video?.progress ?? 0) })}</Badge> : null}
        {videoState === 'Failed' ? <Badge tone="red">{t('media.video.statusFailed')}</Badge> : null}
      </div>
      {content.seriesId && content.seasonNumber !== null && content.episodeNumber !== null ? (
        <p className="flex flex-wrap items-center gap-2 text-base text-ink">
          <ListVideo aria-hidden="true" className="size-5 shrink-0 text-primary" />
          {t('content.episodeOf', { episode: format.number(content.episodeNumber), season: format.number(content.seasonNumber) })}
          <Link to={`/admin/series/${content.seriesId}`} dir="auto" className="font-bold text-primary hover:underline">
            {content.seriesTitle}
          </Link>
        </p>
      ) : null}
      {videoBlocksPublishing && content.status !== 'Published' ? (
        <FormNotice tone={videoState === 'Failed' ? 'warning' : 'info'}>{t(videoState === 'Failed' ? 'content.videoFailedNotice' : 'content.videoProcessingNotice')}</FormNotice>
      ) : null}
      {waitsForApproval && canPublish && content.status !== 'Archived' ? <FormNotice tone="info">{t('content.review.approvalNeeded')}</FormNotice> : null}
      <DetailList
        items={[
          { label: t('common:fields.publishedAt'), value: content.publishedAt ? format.dateTime(content.publishedAt) : missing },
          { label: t('common:fields.views'), value: format.number(content.viewCount) },
          { label: t('common:fields.createdAt'), value: format.dateTime(content.createdAt) },
          { label: t('common:fields.updatedAt'), value: content.updatedAt ? format.dateTime(content.updatedAt) : missing },
        ]}
      />
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {actions.map((action) => (
          <Button
            key={action}
            size="sm"
            variant={action === 'publish' ? 'primary' : 'outline'}
            icon={ACTION_ICONS[action]}
            loading={runAction.isPending && runAction.variables?.action === action}
            disabled={runAction.isPending || (action === 'publish' && (videoBlocksPublishing || waitsForApproval))}
            onClick={() => (action === 'approve' || action === 'requestChanges' ? setReviewing(action) : runAction.mutate({ id: content.id, action }))}
          >
            {t(`content.actions.${action}`)}
          </Button>
        ))}
        {canPublish && content.status !== 'Archived' ? (
          <Button
            size="sm"
            variant="outline"
            icon={content.isFeatured ? <StarOff aria-hidden="true" className="size-4" /> : <Star aria-hidden="true" className="size-4" />}
            loading={featured.isPending}
            onClick={() => featured.mutate({ id: content.id, isFeatured: !content.isFeatured })}
          >
            {content.isFeatured ? t('content.actions.unfeature') : t('content.actions.feature')}
          </Button>
        ) : null}
        {content.status === 'Published' ? (
          <LinkButton to={`/content/${encodeURIComponent(content.slug)}`} size="sm" variant="ghost" icon={<ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />}>
            {t('content.publicPage')}
          </LinkButton>
        ) : null}
        {canManage ? (
          <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => setConfirmDelete(true)}>
            {t('common:actions.delete')}
          </Button>
        ) : null}
      </div>
      <PublishingHistory contentId={content.id} />
      {reviewing ? (
        <ReviewNoteDialog
          action={reviewing}
          name={content.title}
          pending={runAction.isPending}
          onClose={() => setReviewing(null)}
          onConfirm={(note) => runAction.mutate({ id: content.id, action: reviewing, note }, { onSuccess: () => setReviewing(null) })}
        />
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        title={t('common:confirm.deleteTitle')}
        body={t('common:confirm.deleteBody', { name: content.title })}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(content.id, { onSuccess: () => void navigate('/admin/content'), onSettled: () => setConfirmDelete(false) })}
      />
    </AdminCard>
  );
}

/** Every editorial step of the item, newest first: who took it, when, and the note a reviewer left. */
function PublishingHistory({ contentId }: { contentId: string }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const history = useContentHistory(contentId);
  const entries = history.data ?? [];

  if (entries.length === 0) {
    return null;
  }

  return (
    <section aria-label={t('content.review.history')} className="flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="text-base font-bold text-ink">{t('content.review.history')}</h3>
      <ol className="flex flex-col gap-3">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-1 rounded-xl bg-mist/60 p-3">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-bold text-primary">{t(`content.review.steps.${entry.action}`)}</span>
              {entry.actorName ? (
                <span className="text-ink">
                  <bdi>{entry.actorName}</bdi>
                </span>
              ) : null}
              <time dateTime={entry.createdAt} className="text-ink-muted">
                {format.dateTime(entry.createdAt)}
              </time>
            </span>
            {entry.note ? (
              <p dir="auto" className="whitespace-pre-wrap break-words text-base text-ink">
                {entry.note}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
