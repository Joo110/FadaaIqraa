import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';

import logoFull240 from '@/assets/images/logo-full-240.webp';
import logoFull416 from '@/assets/images/logo-full-416.webp';
import { AssistantWidget } from '@/modules/assistant/AssistantWidget';
import { usePlatformIdentity } from '@/modules/platform/hooks/usePlatform';
import { LanguageSelector } from '@/shared/components/LanguageSelector';
import { ThemeSelector } from '@/shared/components/ThemeSelector';
import { PageLoader } from '@/shared/ui/States';

export function AuthLayout() {
  const { t } = useTranslation();
  const identity = usePlatformIdentity();

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-deep text-white lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-8 lg:p-12">
        <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-25" />
        <Link to="/" className="relative flex w-64 items-center justify-center rounded-[2.5rem] bg-[#fcf4e9] p-6 shadow-raised ring-1 ring-gold/70">
          <img
            src={identity.logoUrl ?? logoFull416}
            srcSet={identity.logoUrl ? undefined : `${logoFull240} 240w, ${logoFull416} 416w`}
            sizes={identity.logoUrl ? undefined : '208px'}
            alt={`${t('brand.name')} ${t('brand.latinName')}`}
            width={416}
            height={491}
            decoding="async"
            className="h-auto w-full object-contain"
          />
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
          <div className="flex items-center gap-2">
            <ThemeSelector tone="light" />
            <LanguageSelector tone="light" />
          </div>
        </header>
        <main id="main-content" className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-lg">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <AssistantWidget />
    </div>
  );
}
