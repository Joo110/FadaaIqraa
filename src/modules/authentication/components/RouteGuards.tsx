import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';

import { ForbiddenScreen } from '@/shared/components/StatusScreen';
import { PageLoader } from '@/shared/ui/States';

import { usePermissions, useSession } from '../hooks/useSession';

export function safeReturnUrl(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return fallback;
  }

  return value;
}

export function loginPathFor(pathname: string, search = ''): string {
  return `/login?returnUrl=${encodeURIComponent(`${pathname}${search}`)}`;
}

export function RequireAuth({ children }: { children?: ReactNode }) {
  const { status } = useSession();
  const location = useLocation();

  if (status === 'loading') {
    return <PageLoader />;
  }

  if (status === 'anonymous') {
    return <Navigate to={loginPathFor(location.pathname, location.search)} replace />;
  }

  return <>{children ?? <Outlet />}</>;
}

export function RequirePermission({ anyOf, children }: { anyOf?: readonly string[]; children?: ReactNode }) {
  const { status } = useSession();
  const permissions = usePermissions();
  const location = useLocation();

  if (status === 'loading') {
    return <PageLoader />;
  }

  if (status === 'anonymous') {
    return <Navigate to={loginPathFor(location.pathname, location.search)} replace />;
  }

  const allowed = anyOf ? permissions.hasAny(anyOf) : permissions.isStaff;

  if (!allowed) {
    return <ForbiddenScreen />;
  }

  return <>{children ?? <Outlet />}</>;
}

export function GuestOnly({ children }: { children?: ReactNode }) {
  const { status } = useSession();
  const permissions = usePermissions();
  const [searchParams] = useSearchParams();

  if (status === 'loading') {
    return <PageLoader />;
  }

  if (status === 'authenticated') {
    return <Navigate to={safeReturnUrl(searchParams.get('returnUrl'), permissions.isStaff ? '/admin' : '/')} replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
