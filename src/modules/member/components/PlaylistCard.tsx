import { ListVideo } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PatternArt } from '@/shared/components/PatternArt';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';

import type { Playlist } from '../types/member.types';

/** A playlist as a card: the pictures of its first items side by side, its name and how many items it holds. */
export function PlaylistCard({ playlist }: { playlist: Playlist }) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const covers = playlist.covers.slice(0, 4);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-shadow hover:shadow-raised">
      <div className={cn('grid aspect-video gap-px overflow-hidden bg-line', covers.length > 1 ? 'grid-cols-2' : 'grid-cols-1', covers.length > 2 && 'grid-rows-2')}>
        {covers.length === 0 ? (
          <PatternArt tone="deep" icon={<ListVideo className="size-12" />} />
        ) : (
          covers.map((cover, index) => (
            <SmartImage
              key={`${cover}:${index}`}
              src={cover}
              alt=""
              sizes="(min-width: 1024px) 12vw, 45vw"
              className={cn('size-full', covers.length === 3 && index === 0 && 'row-span-2')}
              fallback={<PatternArt tone="deep" />}
            />
          ))
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="line-clamp-2 text-lg font-bold leading-8 text-primary">
          <Link to={`/account/playlists/${playlist.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
            <bdi>{playlist.name}</bdi>
          </Link>
        </h3>
        <p className="text-sm font-medium text-ink-muted">{t('playlists.itemCount', { formatted: format.number(playlist.itemCount) })}</p>
      </div>
    </article>
  );
}
