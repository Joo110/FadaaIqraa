import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import emblem3x from '@/assets/images/logo-emblem-144.webp';
import emblem1x from '@/assets/images/logo-emblem-48.webp';
import emblem2x from '@/assets/images/logo-emblem-96.webp';
import { cn } from '@/shared/utils/cn';

export interface BrandLogoProps {
  tone?: 'onDark' | 'onLight';
  to?: string;
  customLogoUrl?: string | null;
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ tone = 'onDark', to = '/', customLogoUrl, compact = false, className }: BrandLogoProps) {
  const { t } = useTranslation();
  const [customFailed, setCustomFailed] = useState(false);
  const name = t('brand.name');
  const latinName = t('brand.latinName');
  const showCustom = Boolean(customLogoUrl) && !customFailed;

  return (
    <Link to={to} aria-label={`${name} ${latinName}`} className={cn('flex shrink-0 items-center gap-3 rounded-2xl', className)}>
      {showCustom ? (
        <img src={customLogoUrl ?? undefined} alt="" className="h-12 w-auto max-w-44 object-contain" onError={() => setCustomFailed(true)} />
      ) : (
        <>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#fcf4e9] p-1 shadow-sm ring-1 ring-gold/60">
            <img
              src={emblem2x}
              srcSet={`${emblem1x} 1x, ${emblem2x} 2x, ${emblem3x} 3x`}
              alt=""
              width={48}
              height={48}
              decoding="async"
              className="size-full object-contain"
            />
          </span>
          {compact ? null : (
            <span className="flex flex-col leading-tight max-[339px]:hidden">
              <span className={cn('text-xl font-bold', tone === 'onDark' ? 'text-white' : 'text-primary')}>{name}</span>
              {latinName === name ? null : (
                <span dir="ltr" className="text-[0.7rem] font-semibold tracking-[0.3em] text-gold max-[419px]:hidden">
                  {latinName}
                </span>
              )}
            </span>
          )}
        </>
      )}
    </Link>
  );
}
