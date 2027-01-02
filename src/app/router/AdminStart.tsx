import { Navigate } from 'react-router-dom';

import { firstPermittedPath } from '@/layouts/components/adminNavigation';
import { usePermissions } from '@/modules/authentication';
import { ForbiddenScreen } from '@/shared/components/StatusScreen';

/** Where the dashboard opens for someone who may not see its first page: the first section they may use. */
export function AdminStart() {
  const permissions = usePermissions();
  const fallback = firstPermittedPath(permissions.hasAny);

  return fallback ? <Navigate to={fallback} replace /> : <ForbiddenScreen />;
}
