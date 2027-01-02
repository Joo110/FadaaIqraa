import { useMemo, useSyncExternalStore } from 'react';

import { MEMBER_PERMISSIONS } from '../constants/permissions';
import { sessionStore } from '../store/sessionStore';
import type { SessionState } from '../types/auth.types';

export function useSession(): SessionState {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, sessionStore.getSnapshot);
}

export interface PermissionChecker {
  has: (code: string) => boolean;
  hasAny: (codes: readonly string[]) => boolean;
  isStaff: boolean;
}

export function usePermissions(): PermissionChecker {
  const { user } = useSession();

  return useMemo(() => {
    const granted = new Set(user?.permissions ?? []);

    return {
      has: (code) => granted.has(code),
      hasAny: (codes) => codes.some((code) => granted.has(code)),
      isStaff: [...granted].some((code) => !MEMBER_PERMISSIONS.has(code)),
    };
  }, [user]);
}
