import { Menu, Radio, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { usePlatformIdentity } from '@/modules/platform/hooks/usePlatform';
import { BrandLogo } from '@/shared/components/BrandLogo';
import { LanguageSelector } from '@/shared/components/LanguageSelector';
import { ThemeSelector } from '@/shared/components/ThemeSelector';
import { IconButton } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

import { HeaderSearch } from './HeaderSearch';
import { usePublicNavigation } from './usePublicNavigation';
import type { PublicNavItem } from './usePublicNavigation';
import { UserMenu } from './UserMenu';

function MobileMenu({ open, onClose, items }: { open: boolean; onClose: () => void; items: PublicNavItem[] }) {
  const { t } = useTranslation(['navigation', 'common']);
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
      aria-label={t('common:a11y.mainNavigation')}
      className="my-0 ms-0 me-auto h-dvh max-h-dvh w-[min(88vw,24rem)]"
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
        <div className="flex h-full flex-col overflow-y-auto bg-deep text-white">
          <div className="flex items-center justify-between gap-3 border-b border-gold/20 px-4 py-3">
            <BrandLogo />
            <IconButton label={t('common:a11y.closeMenu')} tone="dark" onClick={onClose}>
              <X aria-hidden="true" className="size-6" />
            </IconButton>
          </div>
          <nav aria-label={t('common:a11y.mainNavigation')} className="flex flex-col gap-1 p-4">
            {items.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                aria-current={item.active ? 'page' : undefined}
                onClick={onClose}
                className={cn(
                  'rounded-xl px-4 py-3 text-lg font-semibold transition-colors',
                  item.active ? 'bg-gold text-deep' : 'text-white hover:bg-white/10',
                )}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/live" onClick={onClose} className="flex items-center gap-2 rounded-xl px-4 py-3 text-lg font-semibold text-white hover:bg-white/10">
              <Radio aria-hidden="true" className="size-5 text-live" />
              {t('main.live')}
            </Link>
            <Link to="/search" onClick={onClose} className="flex items-center gap-2 rounded-xl px-4 py-3 text-lg font-semibold text-white hover:bg-white/10">
              <Search aria-hidden="true" className="size-5 text-gold" />
              {t('main.search')}
            </Link>
          </nav>
          <div className="mt-auto flex flex-col gap-3 p-4">
            <ThemeSelector variant="inline" />
            <LanguageSelector variant="inline" onChanged={onClose} />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

export function PublicHeader() {
  const { t } = useTranslation(['navigation', 'common']);
  const items = usePublicNavigation();
  const identity = usePlatformIdentity();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-gold/25 bg-deep/95 text-white backdrop-blur">
      <div className="container-page flex h-18 items-center justify-between gap-3 sm:gap-4">
        <BrandLogo customLogoUrl={identity.logoDarkUrl} />

        <HeaderSearch className="hidden min-w-0 max-w-md flex-1 lg:block" />

        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/live"
            className="hidden h-10 items-center gap-2 rounded-full border border-live/60 px-3 text-sm font-semibold text-white transition-colors hover:bg-live/20 md:inline-flex"
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-live animate-pulse" />
            {t('main.live')}
          </Link>
          <Link
            to="/search"
            aria-label={t('main.search')}
            title={t('main.search')}
            className="inline-flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 max-sm:hidden lg:hidden"
          >
            <Search aria-hidden="true" className="size-5" />
          </Link>
          <ThemeSelector className="max-sm:hidden" />
          <LanguageSelector />
          <UserMenu />
          <IconButton label={t('common:a11y.openMenu')} tone="dark" className="xl:hidden" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu aria-hidden="true" className="size-6" />
          </IconButton>
        </div>
      </div>

      <nav aria-label={t('common:a11y.mainNavigation')} className="hidden border-t border-white/10 xl:block">
        <div className="container-page">
          <ul className="mx-auto flex h-12 w-fit max-w-full items-center gap-1 overflow-x-auto scrollbar-none">
            {items.map((item) => (
              <li key={item.key} className="shrink-0">
                <Link
                  to={item.to}
                  aria-current={item.active ? 'page' : undefined}
                  className={cn(
                    'relative block rounded-full px-4 py-1.5 text-base font-semibold transition-colors',
                    item.active ? 'bg-gold/8 text-gold' : 'text-white hover:bg-white/10 hover:text-gold',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} items={items} />
    </header>
  );
}
