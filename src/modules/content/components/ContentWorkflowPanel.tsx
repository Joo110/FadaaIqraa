import { Archive, ArchiveRestore, CircleCheck, ExternalLink, Send, Star, StarOff, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, DetailList } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, LinkButton } from '@/shared/ui';

import { availableContentActions, CONTENT_STATUS_TONES } from '../constants/workflow';
import { useContentAction, useContentFeatured, useDeleteContent } from '../hooks/useAdminContent';
import type { AdminContent, ContentWorkflowAction } from '../types/content.types';

const ACTION_ICONS: Record<ContentWorkflowAction, ReactNode> = {
  submit: <Send aria-hidden="true" className="size-4 rtl:-scale-x-100" />,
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
  const actions = availableContentActions(content.status, permissions.has);
  const canPublish = permissions.has(PERMISSIONS.contentPublish);
  const canManage = permissions.has(PERMISSIONS.contentManage);
  const missing = t('common:state.notProvided');

  return (
    <AdminCard title={t('content.workflowTitle')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={CONTENT_STATUS_TONES[content.status]}>{t(`common:enums.contentStatus.${content.status}`)}</Badge>
        {content.isFeatured ? (
          <Badge tone="gold" icon={<Star aria-hidden="true" className="size-3.5" />}>
            {t('common:fields.featured')}
          </Badge>
        ) : null}
      </div>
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
            disabled={runAction.isPending}
            onClick={() => runAction.mutate({ id: content.id, action })}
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
