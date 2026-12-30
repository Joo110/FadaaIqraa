export { GuestOnly, loginPathFor, RequireAuth, RequirePermission, safeReturnUrl } from './components/RouteGuards';
export { PERMISSIONS } from './constants/permissions';
export type { PermissionCode } from './constants/permissions';
export { clearPrivateQueries, useChangePassword, useLogin, useLogout, useRegister, useUpdateProfile } from './hooks/useAuthMutations';
export { usePermissions, useSession } from './hooks/useSession';
export { authService } from './services/authService';
export { bootstrapSession, refreshSession, sessionStore, watchSessionCopies } from './store/sessionStore';
export type { AuthResponse, CurrentUser, SessionState } from './types/auth.types';
