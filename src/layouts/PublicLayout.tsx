import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration } from 'react-router-dom';

import { AnnouncementBar } from '@/modules/announcement/components/AnnouncementBar';
import { AssistantWidget } from '@/modules/assistant/AssistantWidget';
import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { PageLoader } from '@/shared/ui/States';

import { PublicFooter } from './components/PublicFooter';
import { PublicHeader } from './components/PublicHeader';

// The bar is not needed to draw a page, so its code arrives after the page itself.
const PrayerTicker = lazy(() => import('@/modules/prayer/PrayerTicker').then((module) => ({ default: module.PrayerTicker })));

export function PublicLayout() {
  const { t } = useTranslation();
  const settings = usePublicSettings();
  const tickerOff = settings.data?.values['prayer.tickerEnabled'] === 'false';

  return (
    // On a phone the bar at the bottom lies over the page, so the page ends that much earlier.
    <div className="flex min-h-dvh flex-col bg-canvas max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <a
        href="#main-content"
        className="fixed start-4 top-4 z-[110] -translate-y-24 rounded-full bg-gold px-5 py-2 font-bold text-deep transition-transform focus:translate-y-0"
      >
        {t('a11y.skipToContent')}
      </a>
      <ErrorBoundary fallback={null}>
        <AnnouncementBar />
      </ErrorBoundary>
      <PublicHeader />
      {/* The prayer times bar, right under the menu. Its height is kept free from the first paint, so the page does not jump when it arrives. */}
      {tickerOff ? null : (
        <div className="min-h-[calc(2.75rem+2px)] bg-primary">
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <PrayerTicker />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      {/* At least one screen tall: the footer then never shows above content that is still loading, only to be pushed away by it. */}
      <main id="main-content" tabIndex={-1} className="min-h-dvh flex-1">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <PublicFooter />
      <AssistantWidget />
      <ScrollRestoration />
    </div>
  );
}
