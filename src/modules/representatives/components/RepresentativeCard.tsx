import { ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { CountryLabel } from '@/modules/countries';
import { AvatarArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { Badge } from '@/shared/ui/Badge';
import { cn } from '@/shared/utils/cn';

import type { RepresentativeSummary } from '../types/representative.types';

export function RepresentativePhoto({ photoUrl, className, priority, sizes = '160px' }: { photoUrl: string | null; className?: string; priority?: ImagePriority; sizes?: string }) {
  return (
    <SmartImage
      src={photoUrl}
      alt=""
      priority={priority}
      sizes={sizes}
      className={cn('aspect-square shrink-0 overflow-hidden rounded-full border border-gold/40', className)}
      fallback={<AvatarArt icon={UserRound} />}
    />
  );
}

/** The badge every active representative carries: it says the person speaks for the platform in that country. */
export function RepresentativeBadge({ tone = 'gold' }: { tone?: 'gold' | 'onDeep' }) {
  const { t } = useTranslation('common');

  return (
    <Badge tone={tone} icon={<ShieldCheck aria-hidden="true" className="size-4" />}>
      {t('badges.representative')}
    </Badge>
  );
}

export interface RepresentativeCardProps {
  representative: RepresentativeSummary;
  tone?: 'light' | 'dark';
  imagePriority?: ImagePriority;
}

export function RepresentativeCard({ representative, tone = 'light', imagePriority }: RepresentativeCardProps) {
  const { t } = useTranslation('common');
  const dark = tone === 'dark';

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col items-center gap-3 rounded-2xl border p-5 text-center transition-all',
        dark ? 'border-gold/30 bg-deep-raised hover:border-gold' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <RepresentativePhoto photoUrl={representative.photoUrl} priority={imagePriority} className="w-28" />
      <h3 className={cn('flex items-center justify-center gap-1.5 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
        <Link to={`/representatives/${representative.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
          <bdi>{representative.displayName}</bdi>
        </Link>
        {representative.isVerified ? <VerifiedMark label={t('badges.verified')} className="size-5" /> : null}
      </h3>
      <RepresentativeBadge tone={dark ? 'onDeep' : 'gold'} />
      {representative.roleTitle ? (
        <p dir="auto" className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {representative.roleTitle}
        </p>
      ) : null}
      <div className={cn('mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-sm', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
        <CountryLabel code={representative.countryCode} flagClassName="w-5" />
        {representative.city ? <bdi>{representative.city}</bdi> : null}
      </div>
    </article>
  );
}

export function RepresentativeGrid({ representatives, tone = 'light', leading = false }: { representatives: RepresentativeSummary[]; tone?: 'light' | 'dark'; leading?: boolean }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {representatives.map((representative, index) => (
        <li key={representative.id}>
          <RepresentativeCard representative={representative} tone={tone} imagePriority={leadingImagePriority(index, leading)} />
        </li>
      ))}
    </ul>
  );
}
