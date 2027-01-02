import { Check, Clock, Heart, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

import { useFavorite, useFollow, usePersonFollow, useWatchLater } from '../hooks/useLibrary';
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

export interface WatchLaterButtonProps {
  contentItemId: string;
  /** The name of the item, read to assistive technology together with the action. */
  name: string;
  /** `card` is the round button that lies on a card; `full` is a labelled button for a page of its own. */
  variant?: 'card' | 'full';
  tone?: 'light' | 'dark';
  className?: string;
}

export function WatchLaterButton({ contentItemId, name, variant = 'card', tone = 'light', className }: WatchLaterButtonProps) {
  const { t } = useTranslation('common');
  const { isSaved, pending, toggle } = useWatchLater(contentItemId);
  const label = t(isSaved ? 'library.removeFromLater' : 'library.watchLater');

  if (variant === 'full') {
    return (
      <Button
        variant={tone === 'dark' ? 'outlineLight' : 'outline'}
        aria-pressed={isSaved}
        aria-label={`${label}: ${name}`}
        loading={pending}
        onClick={toggle}
        className={className}
        icon={isSaved ? <Check aria-hidden="true" className="size-5" /> : <Clock aria-hidden="true" className="size-5" />}
      >
        {t(isSaved ? 'library.inWatchLater' : 'library.watchLater')}
      </Button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={isSaved}
      aria-label={`${label}: ${name}`}
      title={label}
      disabled={pending}
      onClick={toggle}
      className={cn(
        'relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-60',
        tone === 'dark' ? 'border-gold/40 bg-deep/95 text-white hover:border-gold' : 'border-line bg-surface text-ink-muted hover:border-primary hover:text-primary',
        isSaved && (tone === 'dark' ? 'border-gold text-gold hover:text-gold' : 'border-primary text-primary'),
        className,
      )}
    >
      {isSaved ? <Check aria-hidden="true" className="size-5" /> : <Clock aria-hidden="true" className="size-5" />}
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

export interface PersonFollowButtonProps {
  personId: string;
  name: string;
  followerCount?: number;
  /** Called with the new number of followers once the server has answered. */
  onChange?: (followerCount: number) => void;
  tone?: 'light' | 'dark';
  className?: string;
}

/** Follow a scholar or a presenter. The same button as for a channel, with the count of the profile. */
export function PersonFollowButton({ personId, name, followerCount, onChange, tone = 'dark', className }: PersonFollowButtonProps) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const { isFollowing, pending, toggle } = usePersonFollow(personId, onChange);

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
      {followerCount !== undefined ? (
        <span className={cn('text-base font-semibold', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {t('library.followers', { formatted: format.number(followerCount) })}
        </span>
      ) : null}
    </div>
  );
}
