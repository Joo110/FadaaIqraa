import { lazy, Suspense } from 'react';

import { useSession } from '@/modules/authentication';

const NotificationBell = lazy(() => import('@/modules/notifications/components/NotificationBell').then((module) => ({ default: module.NotificationBell })));

/**
 * The bell of the header. Only a signed-in member has notifications, so the bell and everything behind it is fetched
 * once somebody is signed in; until it is there a space of its size keeps the header from moving.
 */
export function HeaderNotifications() {
  const { status } = useSession();

  if (status !== 'authenticated') {
    return null;
  }

  return (
    <Suspense fallback={<span aria-hidden="true" className="inline-block size-10" />}>
      <NotificationBell />
    </Suspense>
  );
}
