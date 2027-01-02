import { lazy } from 'react';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';

const DashboardPage = lazy(() => import('@/modules/dashboard/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
// The menu of the dashboard, with its icons, is fetched with the dashboard and not by every visitor of the site.
const AdminStart = lazy(() => import('./AdminStart').then((module) => ({ default: module.AdminStart })));

export function AdminIndex() {
  const permissions = usePermissions();

  return permissions.has(PERMISSIONS.dashboardView) ? <DashboardPage /> : <AdminStart />;
}
