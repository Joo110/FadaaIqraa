import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';
import { responsiveSources } from '@/shared/utils/storedImages';

/**
 * How soon an image is fetched. Images load lazily, which for an image already on the screen means at once;
 * `high` marks the one image that is likely the largest thing on the first screen, so the browser fetches it first.
 */
export type ImagePriority = 'lazy' | 'high';

/**
 * The priority for the image of the card at `index` in the list that opens a page. Only the first card is certain
 * to be on the first screen of a phone; marking more of them made them compete with it for a slow connection.
 */
export function leadingImagePriority(index: number, leading: boolean | undefined): ImagePriority {
  return leading && index === 0 ? 'high' : 'lazy';
}

const ImageHoldContext = createContext(false);

/**
 * Keeps the images inside from being fetched for as long as `hold` is set; each keeps its place, so nothing moves
 * when they appear. A page uses it while the picture that fills its first screen is on its way: on a slow
 * connection the images further down would otherwise share the line with it. An image marked `high` is never held.
 */
export function ImageHold({ hold, children }: { hold: boolean; children: ReactNode }) {
  return <ImageHoldContext.Provider value={hold}>{children}</ImageHoldContext.Provider>;
}

export interface SmartImageProps {
  src?: string | null;
  alt: string;
  fallback: ReactNode;
  className?: string;
  fit?: 'cover' | 'contain';
  priority?: ImagePriority;
  /** Called once the image is there, or is known not to come. */
  onSettled?: () => void;
  /**
   * How wide the image is drawn, in the words of the `sizes` attribute. It only matters for images uploaded to the
   * platform, which come in several widths; the default suits a card in a grid.
   */
  sizes?: string;
}

/** A card takes the whole width of a phone, half of a tablet, and a third or less of a wide screen. */
export const CARD_IMAGE_SIZES = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw';

/**
 * A card of a row that is swiped sideways on a phone is narrower than the screen (cardList.ts caps it at 320 px, or
 * 384 px on a small tablet), so a phone needs a smaller copy of its picture than for a card of full width.
 */
export const RAIL_CARD_IMAGE_SIZES = '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, (min-width: 640px) 384px, 320px';

const CardSizesContext = createContext(CARD_IMAGE_SIZES);

/** Tells the card images inside that they are in a row that is swiped sideways on a phone, where cards are narrower. */
export function RailImages({ rail, children }: { rail: boolean; children: ReactNode }) {
  return rail ? <CardSizesContext.Provider value={RAIL_CARD_IMAGE_SIZES}>{children}</CardSizesContext.Provider> : <>{children}</>;
}

export function SmartImage({ src, alt, fallback, className, fit = 'cover', priority = 'lazy', sizes: givenSizes, onSettled }: SmartImageProps) {
  const [failed, setFailed] = useState(false);
  const held = useContext(ImageHoldContext) && priority !== 'high';
  const cardSizes = useContext(CardSizesContext);
  const sizes = givenSizes ?? cardSizes;
  const sources = responsiveSources(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (held && src && !failed) {
    return <div className={cn('relative overflow-hidden', className)} />;
  }

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {src && !failed ? (
        <img
          src={src}
          srcSet={sources?.srcSet}
          sizes={sources ? sizes : undefined}
          width={sources?.width}
          height={sources?.height}
          alt={alt}
          loading={priority === 'high' ? 'eager' : 'lazy'}
          fetchPriority={priority === 'high' ? 'high' : undefined}
          decoding="async"
          onLoad={onSettled}
          onError={() => {
            setFailed(true);
            onSettled?.();
          }}
          className={cn('absolute inset-0 size-full', fit === 'cover' ? 'object-cover' : 'object-contain p-3')}
        />
      ) : (
        <div className="absolute inset-0">{fallback}</div>
      )}
    </div>
  );
}
