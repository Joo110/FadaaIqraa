import { ExternalLink, Menu } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';

import { findLanguage } from '@/i18n/languages';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LanguageSelector } from '@/shared/components/LanguageSelector';
import { IconButton } from '@/shared/ui/Button';
import { PageLoader } from '@/shared/ui/States';

import { findActiveEntry } from './components/adminNavigation';
import { AdminNotifications } from './components/AdminNotifications';
import { AdminDrawer, AdminSidebar } from './components/AdminSidebar';
import { UserMenu } from './components/UserMenu';

export function AdminLayout() {
  const { t, i18n } = useTranslation(['admin', 'navigation', 'common']);
  const location = useLocation();
  const dashboardUntranslated = findLanguage(i18n.language).adminCoverage === 'none';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const activeEntry = findActiveEntry(location.pathname);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-ivory/60 lg:ps-72">
      <a
        href="#main-content"
        className="fixed start-4 top-4 z-[110] -translate-y-24 rounded-full bg-gold px-5 py-2 font-bold text-deep transition-transform focus:translate-y-0"
      >
        {t('common:a11y.skipToContent')}
      </a>
      <AdminSidebar />
      <AdminDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-18 items-center justify-between gap-3 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton label={t('common:a11y.openMenu')} className="lg:hidden" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
              <Menu aria-hidden="true" className="size-6" />
            </IconButton>
            <p className="flex min-w-0 flex-col leading-tight">
              <span className="text-sm font-semibold text-gold-strong">{t('shell.title')}</span>
              <span className="truncate text-lg font-bold text-primary">{activeEntry ? t(`nav.${activeEntry.key}`) : t('shell.title')}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="hidden h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-primary transition-colors hover:border-primary md:inline-flex"
            >
              <ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              {t('navigation:account.viewSite')}
            </Link>
            <AdminNotifications />
            <LanguageSelector tone="light" />
            <UserMenu tone="light" showAdminLink={false} />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {dashboardUntranslated ? (
            <FormNotice tone="info" className="mb-6">
              {t('shell.untranslatedNotice')}
            </FormNotice>
          ) : null}
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
