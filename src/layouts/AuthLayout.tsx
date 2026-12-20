import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';

import logoFullUrl from '@/assets/images/logo-full.webp';
import { usePlatformIdentity } from '@/modules/platform/hooks/usePlatform';
import { LanguageSelector } from '@/shared/components/LanguageSelector';
import { PageLoader } from '@/shared/ui/States';

export function AuthLayout() {
  const { t } = useTranslation();
  const identity = usePlatformIdentity();

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-deep text-white lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-8 lg:p-12">
        <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-25" />
        <Link to="/" className="relative flex w-64 items-center justify-center rounded-[2.5rem] bg-[#fcf4e9] p-6 shadow-raised ring-1 ring-gold/70">
          <img src={identity.logoUrl ?? logoFullUrl} alt={`${t('brand.name')} ${t('brand.latinName')}`} width={441} height={520} className="h-auto w-full object-contain" />
        </Link>
        <div className="relative flex max-w-md flex-col items-center gap-3 text-center">
          <p className="text-3xl font-bold leading-relaxed text-gold">{t('brand.slogan')}</p>
          <p className="text-lg text-on-deep-muted">{t('brand.tagline')}</p>
        </div>
      </aside>
      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/" className="text-base font-semibold text-primary hover:underline">
            {t('actions.backHome')}
          </Link>
          <LanguageSelector tone="light" />
        </header>
        <main id="main-content" className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-lg">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
