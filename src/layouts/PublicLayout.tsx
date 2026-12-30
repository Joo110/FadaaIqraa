import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration } from 'react-router-dom';

import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { PageLoader } from '@/shared/ui/States';

import { PublicFooter } from './components/PublicFooter';
import { PublicHeader } from './components/PublicHeader';

export function PublicLayout() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <a
        href="#main-content"
        className="fixed start-4 top-4 z-[110] -translate-y-24 rounded-full bg-gold px-5 py-2 font-bold text-deep transition-transform focus:translate-y-0"
      >
        {t('a11y.skipToContent')}
      </a>
      <PublicHeader />
      {/* At least one screen tall: the footer then never shows above content that is still loading, only to be pushed away by it. */}
      <main id="main-content" tabIndex={-1} className="min-h-dvh flex-1">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <PublicFooter />
      <ScrollRestoration />
    </div>
  );
}
