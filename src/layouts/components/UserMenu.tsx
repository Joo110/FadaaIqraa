import { Bell, BookOpenText, CircleHelp, Clock, LayoutDashboard, LibraryBig, LogIn, LogOut, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import { loginPathFor, useLogout, usePermissions, useSession } from '@/modules/authentication';
import { SmartImage } from '@/shared/components/SmartImage';
import { LinkButton } from '@/shared/ui/Button';
import { DropdownMenu } from '@/shared/ui/DropdownMenu';
import type { MenuItem } from '@/shared/ui/DropdownMenu';
import { cn } from '@/shared/utils/cn';
import { initialsOf } from '@/shared/utils/format';

/** The name of the role the API gives an appointed representative. */
const REPRESENTATIVE_ROLE = 'Representative';

export interface UserMenuProps {
  tone?: 'dark' | 'light';
  showAdminLink?: boolean;
}

export function UserMenu({ tone = 'dark', showAdminLink = true }: UserMenuProps) {
  const { t } = useTranslation(['navigation', 'common']);
  const { status, user } = useSession();
  const permissions = usePermissions();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();

  if (status === 'loading') {
    return <span aria-hidden="true" className={cn('size-10 rounded-full', tone === 'dark' ? 'skeleton-on-deep' : 'skeleton')} />;
  }

  if (!user) {
    const onAuthPage = location.pathname === '/login' || location.pathname === '/register';

    return (
      <LinkButton
        to={onAuthPage ? '/login' : loginPathFor(location.pathname, location.search)}
        variant={tone === 'dark' ? 'gold' : 'primary'}
        size="sm"
        className="max-sm:size-10 max-sm:px-0"
        icon={<LogIn aria-hidden="true" className="size-4 rtl:-scale-x-100 max-sm:size-5" />}
      >
        <span className="max-sm:sr-only">{t('account.login')}</span>
      </LinkButton>
    );
  }

  const iconClass = 'size-5 text-primary';
  const initials = initialsOf(user.fullName) || <UserRound className="size-5" />;

  // The lists of the library are one step away on its first page; the menu keeps the places a member goes most.
  const items: MenuItem[] = [
    { key: 'profile', label: t('account.profile'), to: '/account', icon: <UserRound aria-hidden="true" className={iconClass} /> },
    { key: 'library', label: t('main.myLibrary'), to: '/account/library', icon: <LibraryBig aria-hidden="true" className={iconClass} /> },
    { key: 'watchLater', label: t('account.watchLater'), to: '/account/watch-later', icon: <Clock aria-hidden="true" className={iconClass} /> },
    { key: 'notifications', label: t('account.notifications'), to: '/account/notifications', icon: <Bell aria-hidden="true" className={iconClass} /> },
    { key: 'courses', label: t('account.myCourses'), to: '/account/courses', icon: <BookOpenText aria-hidden="true" className={iconClass} /> },
    { key: 'questions', label: t('account.myQuestions'), to: '/account/questions', icon: <CircleHelp aria-hidden="true" className={iconClass} /> },
    { key: 'preferences', label: t('account.preferences'), to: '/account/preferences', icon: <SlidersHorizontal aria-hidden="true" className={iconClass} /> },
  ];

  // The role, not the permission: a super administrator holds every permission without being a representative.
  if (user.roles.includes(REPRESENTATIVE_ROLE)) {
    items.push({ key: 'representative', label: t('account.representative'), to: '/account/representative', icon: <ShieldCheck aria-hidden="true" className={iconClass} /> });
  }

  if (permissions.isStaff && showAdminLink) {
    items.push({ key: 'admin', label: t('account.admin'), to: '/admin', icon: <LayoutDashboard aria-hidden="true" className={iconClass} /> });
  }

  items.push({
    key: 'logout',
    label: t('account.logout'),
    tone: 'danger',
    icon: <LogOut aria-hidden="true" className="size-5 rtl:-scale-x-100" />,
    onSelect: () => logout.mutate(undefined, { onSettled: () => navigate('/') }),
  });

  return (
    <DropdownMenu
      label={t('common:a11y.userMenu')}
      items={items}
      triggerClassName={cn(
        'inline-flex size-10 items-center justify-center rounded-full border text-sm font-bold transition-colors',
        tone === 'dark' ? 'border-gold/60 bg-deep text-gold hover:bg-deep-raised' : 'border-primary/30 bg-mist text-primary hover:border-primary',
      )}
      trigger={
        user.avatarUrl ? (
          // The person's own picture, when they have one. The button is already named, so the picture says nothing
          // to a screen reader; if it cannot be loaded, the initials take its place.
          <SmartImage
            src={user.avatarUrl}
            alt=""
            sizes="40px"
            className="size-full rounded-full"
            fallback={
              <span aria-hidden="true" className="flex size-full items-center justify-center">
                {initials}
              </span>
            }
          />
        ) : (
          <span aria-hidden="true">{initials}</span>
        )
      }
      header={
        <div className="mb-1 border-b border-line px-3 pb-3 pt-1">
          <p className="truncate text-base font-bold text-primary">{user.fullName}</p>
          <p dir="ltr" className="truncate text-start text-sm text-ink-muted rtl:text-end">
            {user.email}
          </p>
        </div>
      }
    />
  );
}
