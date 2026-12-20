import { lazy } from 'react';
import { Navigate } from 'react-router-dom';

import { firstPermittedPath } from '@/layouts/components/adminNavigation';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { ForbiddenScreen } from '@/shared/components/StatusScreen';

const DashboardPage = lazy(() => import('@/modules/dashboard/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));

export function AdminIndex() {
  const permissions = usePermissions();

  if (permissions.has(PERMISSIONS.dashboardView)) {
    return <DashboardPage />;
  }

  const fallback = firstPermittedPath(permissions.hasAny);

  return fallback ? <Navigate to={fallback} replace /> : <ForbiddenScreen />;
}
