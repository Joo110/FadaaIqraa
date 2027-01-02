import { ImageOff, Music, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import type { MediaAsset } from '../types/media.types';
import { formatBytes } from '../utils/imageFiles';

export interface MediaTileProps {
  asset: MediaAsset;
  onOpen: (asset: MediaAsset) => void;
  /** What activating the tile does, for people who use a screen reader: "details of …" or "choose …". */
  actionLabel: string;
  selected?: boolean;
  /** How wide a tile is drawn where the list sits; the default is the library page. */
  sizes?: string;
}

/** Measured on the library page: about 300 px on a wide screen, 210 px on a laptop, 160 px on a phone. */
export const LIBRARY_TILE_SIZES = '(min-width: 1536px) 16vw, (min-width: 1024px) 17vw, (min-width: 640px) 30vw, 44vw';
/** The picker is a dialog of a fixed width, so its tiles do not grow with the screen. */
export const PICKER_TILE_SIZES = '(min-width: 640px) 280px, 44vw';

/** One image of the library: a small copy of it, its name, its size, and whether anything uses it. */
export function MediaTile({ asset, onOpen, actionLabel, selected = false, sizes = LIBRARY_TILE_SIZES }: MediaTileProps) {
  const { t, i18n } = useTranslation('admin');
  const format = useFormatters();

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(asset)}
        aria-label={`${actionLabel}: ${asset.fileName}`}
        aria-pressed={selected || undefined}
        className={cn(
          'group flex w-full flex-col overflow-hidden rounded-2xl border bg-surface text-start shadow-card transition hover:border-primary/50 focus:outline-none focus-visible:ring-3 focus-visible:ring-gold/50',
          selected ? 'border-primary ring-2 ring-primary/40' : 'border-line',
        )}
      >
        {asset.type === 'Image' ? (
          <SmartImage
            src={asset.url}
            sizes={sizes}
            alt={asset.altText ?? ''}
            fit="contain"
            className="aspect-[4/3] w-full bg-mist"
            fallback={
              <span className="flex size-full items-center justify-center text-ink-muted">
                <ImageOff aria-hidden="true" className="size-8" />
              </span>
            }
          />
        ) : asset.posterUrl ? (
          <SmartImage
            src={asset.posterUrl}
            sizes={sizes}
            alt=""
            className="aspect-[4/3] w-full bg-deep"
            fallback={
              <span className="flex size-full items-center justify-center text-gold">
                <Video aria-hidden="true" className="size-10" />
              </span>
            }
          />
        ) : (
          <span className="flex aspect-[4/3] w-full items-center justify-center bg-mist text-primary">
            {asset.type === 'Audio' ? <Music aria-hidden="true" className="size-10" /> : <Video aria-hidden="true" className="size-10" />}
          </span>
        )}
        <span className="flex flex-col gap-1.5 p-3">
          <span dir="auto" className="truncate text-sm font-bold text-ink">
            {asset.fileName}
          </span>
          <span className="text-sm text-ink-muted">
            {asset.type === 'Image' ? (
              <bdi dir="ltr">
                {format.number(asset.width)} × {format.number(asset.height)}
              </bdi>
            ) : (
              <bdi dir="ltr">{formatDuration(asset.durationSeconds) ?? '—'}</bdi>
            )}
            {' · '}
            <bdi>{formatBytes(asset.totalSizeBytes, i18n.language)}</bdi>
          </span>
          <span className="flex flex-wrap gap-1.5">
            <Badge tone="neutral">{asset.type === 'Image' ? t(`media.kinds.${asset.kind}`) : t(`media.types.${asset.type}`)}</Badge>
            {asset.type === 'Video' ? <VideoStatusBadge asset={asset} /> : null}
            <Badge tone={asset.usageCount > 0 ? 'green' : 'amber'}>
              {asset.usageCount > 0 ? t('media.usedIn', { count: asset.usageCount, formatted: format.number(asset.usageCount) }) : t('media.unused')}
            </Badge>
          </span>
        </span>
      </button>
    </li>
  );
}

/** Where a video stands: being converted (and how far), ready in its best size, failed, or stored as it is. */
export function VideoStatusBadge({ asset }: { asset: Pick<MediaAsset, 'processingStatus' | 'processingProgress' | 'renditions'> }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const best = asset.renditions[asset.renditions.length - 1];

  switch (asset.processingStatus) {
    case 'Processing':
      return <Badge tone="amber">{t('media.video.statusProcessing', { percent: format.number(asset.processingProgress) })}</Badge>;
    case 'Failed':
      return <Badge tone="red">{t('media.video.statusFailed')}</Badge>;
    case 'Ready':
      return (
        <Badge tone="green">
          {t('media.video.statusReady')}
          {best ? <bdi dir="ltr">{` ${best}p`}</bdi> : null}
        </Badge>
      );
    default:
      return <Badge tone="neutral">{t('media.video.statusOriginal')}</Badge>;
  }
}

export function MediaTileList({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
      {children}
    </ul>
  );
}
