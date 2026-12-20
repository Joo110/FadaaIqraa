import { ExternalLink, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { usePermissions } from '@/modules/authentication';
import { usePlatformIdentity } from '@/modules/platform/hooks/usePlatform';
import { BrandLogo } from '@/shared/components/BrandLogo';
import { IconButton } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

import { ADMIN_HOME_PATH, isNavEntryActive, permittedNavigation } from './adminNavigation';

function AdminNavList({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation(['admin', 'navigation']);
  const { pathname } = useLocation();
  const permissions = usePermissions();
  const groups = permittedNavigation(permissions.hasAny);

  return (
    <nav aria-label={t('shell.sidebarLabel')} className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {groups.map((group) => (
        <div key={group.group} className="flex flex-col gap-1">
          <h2 className="px-3 pb-1 text-sm font-bold text-gold">{t(`shell.groups.${group.group}`)}</h2>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((entry) => {
              const active = isNavEntryActive(entry, pathname);
              const Icon = entry.icon;

              return (
                <li key={entry.key}>
                  <Link
                    to={entry.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-semibold transition-colors',
                      active ? 'bg-gold text-deep' : 'text-white hover:bg-white/10',
                    )}
                  >
                    <Icon aria-hidden="true" className={cn('size-5 shrink-0', active ? 'text-deep' : 'text-gold')} />
                    <span className="min-w-0 truncate">{t(`nav.${entry.key}`)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="mt-auto border-t border-white/10 pt-3">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-semibold text-white hover:bg-white/10">
          <ExternalLink aria-hidden="true" className="size-5 shrink-0 text-gold rtl:-scale-x-100" />
          {t('navigation:account.viewSite')}
        </Link>
      </div>
    </nav>
  );
}

export function AdminSidebar() {
  const identity = usePlatformIdentity();

  return (
    <aside className="fixed inset-y-0 start-0 z-30 hidden w-72 flex-col overflow-hidden bg-deep text-white lg:flex">
      <div aria-hidden="true" className="pattern-gold pointer-events-none absolute inset-0 opacity-10" />
      <div className="relative flex h-18 shrink-0 items-center border-b border-gold/25 px-5">
        <BrandLogo to={ADMIN_HOME_PATH} customLogoUrl={identity.logoDarkUrl} />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <AdminNavList />
      </div>
    </aside>
  );
}

export function AdminDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const identity = usePlatformIdentity();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={t('shell.sidebarLabel')}
      className="my-0 ms-0 me-auto h-dvh max-h-dvh w-[min(88vw,20rem)]"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          onClose();
        }
      }}
    >
      {open ? (
        <div className="flex h-full flex-col bg-deep text-white">
          <div className="flex h-18 shrink-0 items-center justify-between gap-3 border-b border-gold/25 px-4">
            <BrandLogo to={ADMIN_HOME_PATH} customLogoUrl={identity.logoDarkUrl} />
            <IconButton label={t('common:a11y.closeMenu')} tone="dark" onClick={onClose}>
              <X aria-hidden="true" className="size-6" />
            </IconButton>
          </div>
          <AdminNavList onNavigate={onClose} />
        </div>
      ) : null}
    </dialog>
  );
}
