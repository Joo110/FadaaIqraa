import { ExternalLink, Menu, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';

import { findLanguage } from '@/i18n/languages';
import { AssistantWidget } from '@/modules/assistant/AssistantWidget';
import { UploadTray } from '@/modules/mediaLibrary/uploads/UploadTray';
import { AdminTrailProvider } from '@/shared/components/admin/AdminTrail';
import type { AdminTrail } from '@/shared/components/admin/AdminTrail';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LanguageSelector } from '@/shared/components/LanguageSelector';
import { ThemeSelector } from '@/shared/components/ThemeSelector';
import { IconButton } from '@/shared/ui/Button';
import { PageLoader } from '@/shared/ui/States';

import { cn } from '@/shared/utils/cn';

import { ADMIN_HOME_PATH, findActiveEntry } from './components/adminNavigation';
import { AdminNotifications } from './components/AdminNotifications';
import { AdminDrawer, AdminSidebar } from './components/AdminSidebar';
import { UserMenu } from './components/UserMenu';

const SIDEBAR_STORAGE_KEY = 'fadaa-iqraa.admin-sidebar';

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

export function AdminLayout() {
  const { t, i18n } = useTranslation(['admin', 'navigation', 'common']);
  const location = useLocation();
  const dashboardUntranslated = findLanguage(i18n.language).adminCoverage === 'none';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const activeEntry = findActiveEntry(location.pathname);
  const sectionLabel = activeEntry ? t(`nav.${activeEntry.key}`) : null;
  const sectionPath = activeEntry?.to ?? null;
  const dashboardLabel = t('shell.title');
  const trail = useMemo<AdminTrail>(
    () => ({
      home: { label: dashboardLabel, to: ADMIN_HOME_PATH },
      section: sectionLabel !== null && sectionPath !== null && sectionPath !== ADMIN_HOME_PATH ? { label: sectionLabel, to: sectionPath } : null,
      nested: sectionPath !== null && location.pathname.replace(/\/+$/, '') !== sectionPath,
    }),
    [dashboardLabel, sectionLabel, sectionPath, location.pathname],
  );

  const toggleSidebar = () => {
    setSidebarCollapsed((collapsed) => {
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? 'expanded' : 'collapsed');
      } catch {
        // The choice then lasts for this visit only.
      }

      return !collapsed;
    });
  };

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className={cn('min-h-dvh bg-ivory/60 transition-[padding] duration-200', sidebarCollapsed ? 'lg:ps-20' : 'lg:ps-72')}>
      <a
        href="#main-content"
        className="fixed start-4 top-4 z-[110] -translate-y-24 rounded-full bg-gold px-5 py-2 font-bold text-deep transition-transform focus:translate-y-0"
      >
        {t('common:a11y.skipToContent')}
      </a>
      <AdminSidebar collapsed={sidebarCollapsed} />
      <AdminDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-18 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton label={t('common:a11y.openMenu')} className="lg:hidden" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
              <Menu aria-hidden="true" className="size-6" />
            </IconButton>
            <IconButton
              label={sidebarCollapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')}
              className="max-lg:hidden"
              aria-expanded={!sidebarCollapsed}
              onClick={toggleSidebar}
            >
              {sidebarCollapsed ? (
                <PanelRightOpen aria-hidden="true" className="size-6 ltr:-scale-x-100" />
              ) : (
                <PanelRightClose aria-hidden="true" className="size-6 ltr:-scale-x-100" />
              )}
            </IconButton>
            <p className="flex min-w-0 flex-col leading-tight">
              <span className="text-sm font-semibold text-gold-strong">{t('shell.title')}</span>
              <span className="truncate text-lg font-bold text-primary">{activeEntry ? t(`nav.${activeEntry.key}`) : t('shell.title')}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="hidden h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-primary transition-colors hover:border-primary md:inline-flex"
            >
              <ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              {t('navigation:account.viewSite')}
            </Link>
            <AdminNotifications />
            <ThemeSelector tone="light" className="max-sm:hidden" />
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
              <AdminTrailProvider value={trail}>
                <Outlet />
              </AdminTrailProvider>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <UploadTray />
      <AssistantWidget />
      <ScrollRestoration />
    </div>
  );
}
