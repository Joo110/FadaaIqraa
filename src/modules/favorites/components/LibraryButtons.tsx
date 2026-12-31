import { Check, Heart, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

import { useFavorite, useFollow } from '../hooks/useLibrary';
import type { FavoriteType } from '../types/favorites.types';

export interface FavoriteButtonProps {
  type: FavoriteType;
  targetId: string;
  /** The name of the item, read to assistive technology together with the action. */
  name: string;
  /** `card` is the round button that lies on a card; `full` is a labelled button for a page of its own. */
  variant?: 'card' | 'full';
  tone?: 'light' | 'dark';
  className?: string;
}

export function FavoriteButton({ type, targetId, name, variant = 'card', tone = 'light', className }: FavoriteButtonProps) {
  const { t } = useTranslation('common');
  const { isFavorite, pending, toggle } = useFavorite(type, targetId);
  const label = t(isFavorite ? 'library.removeFavorite' : 'library.addFavorite');

  if (variant === 'full') {
    return (
      <Button
        variant={tone === 'dark' ? 'outlineLight' : 'outline'}
        aria-pressed={isFavorite}
        aria-label={`${label}: ${name}`}
        loading={pending}
        onClick={toggle}
        className={className}
        icon={<Heart aria-hidden="true" className={cn('size-5', isFavorite && 'fill-current text-live')} />}
      >
        {t(isFavorite ? 'library.favorited' : 'library.favorite')}
      </Button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      aria-label={`${label}: ${name}`}
      title={label}
      disabled={pending}
      onClick={toggle}
      className={cn(
        'relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-60',
        tone === 'dark' ? 'border-gold/40 bg-deep/95 text-white hover:border-gold' : 'border-line bg-surface text-ink-muted hover:border-primary hover:text-primary',
        isFavorite && 'border-live/60 text-live hover:text-live',
        className,
      )}
    >
      <Heart aria-hidden="true" className={cn('size-5', isFavorite && 'fill-current')} />
    </button>
  );
}

export interface FollowButtonProps {
  stationId: string;
  slug?: string;
  name: string;
  followersCount?: number;
  tone?: 'light' | 'dark';
  className?: string;
}

export function FollowButton({ stationId, slug, name, followersCount, tone = 'dark', className }: FollowButtonProps) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const { isFollowing, pending, toggle } = useFollow(stationId, slug);

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <Button
        variant={isFollowing ? (tone === 'dark' ? 'outlineLight' : 'outline') : 'gold'}
        aria-pressed={isFollowing}
        aria-label={`${t(isFollowing ? 'library.unfollow' : 'library.follow')}: ${name}`}
        loading={pending}
        onClick={toggle}
        icon={isFollowing ? <Check aria-hidden="true" className="size-5" /> : <Plus aria-hidden="true" className="size-5" />}
      >
        {t(isFollowing ? 'library.following' : 'library.follow')}
      </Button>
      {followersCount !== undefined ? (
        <span className={cn('text-base font-semibold', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {t('library.followers', { formatted: format.number(followersCount) })}
        </span>
      ) : null}
    </div>
  );
}
