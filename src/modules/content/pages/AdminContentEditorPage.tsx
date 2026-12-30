import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage } from '@/shared/components/admin/AdminPage';
import { ErrorState, LinkButton, PageLoader } from '@/shared/ui';

import { ContentForm } from '../components/ContentForm';
import { ContentWorkflowPanel } from '../components/ContentWorkflowPanel';
import { useAdminContent } from '../hooks/useAdminContent';
import { isContentType } from '../types/content.types';

function BackLink() {
  const { t } = useTranslation(['admin', 'common']);

  return (
    <LinkButton to="/admin/content" variant="outline" icon={<ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />}>
      {t('content.backToList')}
    </LinkButton>
  );
}

export function AdminContentCreatePage() {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const permissions = usePermissions();
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type');

  return (
    <AdminPage title={t('content.add')} description={t('content.addSubtitle')} actions={<BackLink />}>
      <ContentForm
        content={null}
        initialType={isContentType(requestedType) ? requestedType : undefined}
        canManage={permissions.has(PERMISSIONS.contentManage)}
        onSaved={(saved) => void navigate(`/admin/content/${saved.id}`, { replace: true })}
      />
    </AdminPage>
  );
}

export function AdminContentEditPage() {
  const { t } = useTranslation('admin');
  const { id } = useParams();
  const permissions = usePermissions();
  const content = useAdminContent(id);

  if (content.isPending) {
    return <PageLoader />;
  }

  if (content.isError) {
    return (
      <AdminPage title={t('content.edit')} actions={<BackLink />}>
        <ErrorState error={content.error} onRetry={() => void content.refetch()} />
      </AdminPage>
    );
  }

  return (
    <AdminPage title={t('content.edit')} description={content.data.title} actions={<BackLink />}>
      <ContentWorkflowPanel content={content.data} />
      <ContentForm key={content.data.id} content={content.data} canManage={permissions.has(PERMISSIONS.contentManage)} onSaved={() => undefined} />
    </AdminPage>
  );
}
