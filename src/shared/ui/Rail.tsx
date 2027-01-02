import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/shared/utils/cn';

import { IconButton } from './Button';
import { SectionHeading } from './SectionHeading';
import { Skeleton } from './States';

/**
 * How wide the cards of a rail are. Every size shows one card and a glimpse of the next on a phone, so the row
 * reads as something to swipe, and whole cards from there on.
 */
export type RailSize = 'standard' | 'wide' | 'poster' | 'featured';

const ITEM_WIDTHS: Readonly<Record<RailSize, string>> = {
  standard: 'w-[78%] max-w-80 sm:w-[calc((100%-1.25rem)/2)] sm:max-w-none lg:w-[calc((100%-2.5rem)/3)] xl:w-[calc((100%-3.75rem)/4)]',
  wide: 'w-[86%] max-w-[26rem] sm:w-[calc((100%-1.25rem)/2)] sm:max-w-none xl:w-[calc((100%-2.5rem)/3)]',
  poster: 'w-[44%] max-w-52 sm:w-[calc((100%-2.5rem)/3)] sm:max-w-none md:w-[calc((100%-3.75rem)/4)] lg:w-[calc((100%-5rem)/5)] xl:w-[calc((100%-6.25rem)/6)]',
  featured: 'w-[90%] max-w-[34rem] md:w-[calc((100%-1.25rem)/1.5)] md:max-w-none xl:w-[calc((100%-1.25rem)/2)]',
};

/** The `sizes` of a picture in a card of each width: what `ITEM_WIDTHS` says, in the words of the browser. */
export const RAIL_IMAGE_SIZES: Readonly<Record<RailSize, string>> = {
  standard: '(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 320px',
  wide: '(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 416px',
  poster: '(min-width: 1280px) 17vw, (min-width: 1024px) 20vw, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 208px',
  featured: '(min-width: 1280px) 50vw, (min-width: 768px) 66vw, 544px',
};

const SKELETON_SHAPES: Readonly<Record<RailSize, string>> = {
  standard: 'aspect-video',
  wide: 'aspect-video',
  poster: 'aspect-[2/3]',
  featured: 'aspect-video md:aspect-[21/9]',
};

const LIST_LAYOUT = '-mx-4 flex gap-4 px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0';
const LIST_CLASSES = `${LIST_LAYOUT} snap-x snap-mandatory scroll-px-4 overflow-x-auto scrollbar-none sm:scroll-px-0`;

/** How much of the row one press of an arrow moves: a little under a screenful, so the last card stays as a landmark. */
const PAGE_FRACTION = 0.9;

export interface RailProps<T> {
  title: string;
  subtitle?: string;
  /** The level of the title: `h2` for a part of a page, `h3` for a list inside a part. */
  as?: 'h2' | 'h3';
  items: readonly T[];
  itemKey: (item: T) => string;
  children: (item: T, index: number) => ReactNode;
  size?: RailSize;
  icon?: ReactNode;
  /** Where "view all" leads. Without it the rail has no such link. */
  moreUrl?: string | null;
  /** What that link says, when "view all" is not it. */
  moreLabel?: string;
  /** Drawn between the title and the cards: the tabs that choose what the rail lists. */
  toolbar?: ReactNode;
  /** Drawn instead of the cards while there are none: a placeholder, a message, an error. */
  empty?: ReactNode;
  /** Set when tabs choose what the rail lists: the cards are then the panel of the chosen tab. */
  panel?: { id: string; label: string };
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * A title and one line of cards that moves sideways. Phones and trackpads swipe it; the arrows are for everyone
 * else and appear only when the row holds more than fits. Tabbing through the cards scrolls it as well, and the
 * direction of the page decides which way "next" goes.
 */
export function Rail<T>({ title, subtitle, as, items, itemKey, children, size = 'standard', icon, moreUrl, moreLabel, toolbar, empty, panel, tone = 'dark', className }: RailProps<T>) {
  const { t } = useTranslation('common');
  const list = useRef<HTMLUListElement>(null);
  const [room, setRoom] = useState({ back: false, forward: false });

  useEffect(() => {
    const element = list.current;

    if (!element) {
      return undefined;
    }

    const measure = () => {
      // In a right-to-left page the position counts downwards from zero; its size is what matters here.
      const position = Math.abs(element.scrollLeft);
      const furthest = element.scrollWidth - element.clientWidth;

      setRoom((current) => {
        const next = { back: position > 4, forward: position < furthest - 4 };

        return current.back === next.back && current.forward === next.forward ? current : next;
      });
    };

    measure();
    element.addEventListener('scroll', measure, { passive: true });

    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;

    observer?.observe(element);

    return () => {
      element.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [items.length]);

  const move = (direction: 1 | -1) => {
    const element = list.current;

    if (!element) {
      return;
    }

    const forward = window.getComputedStyle(element).direction === 'rtl' ? -1 : 1;
    const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    element.scrollBy({ left: direction * forward * element.clientWidth * PAGE_FRACTION, behavior: calm ? 'auto' : 'smooth' });
  };

  return (
    <section aria-label={title} className={cn('flex flex-col gap-5', className)}>
      <div className="flex items-end justify-between gap-4">
        <SectionHeading
          tone={tone}
          as={as}
          icon={icon}
          title={title}
          subtitle={subtitle}
          action={moreUrl ? { label: moreLabel ?? t('actions.viewAll'), to: moreUrl } : undefined}
          className="min-w-0 flex-1"
        />
        {room.back || room.forward ? (
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <IconButton tone={tone} label={`${t('pagination.previous')}: ${title}`} disabled={!room.back} onClick={() => move(-1)}>
              <ChevronRight aria-hidden="true" className="size-6 ltr:rotate-180" />
            </IconButton>
            <IconButton tone={tone} label={`${t('pagination.next')}: ${title}`} disabled={!room.forward} onClick={() => move(1)}>
              <ChevronLeft aria-hidden="true" className="size-6 ltr:rotate-180" />
            </IconButton>
          </div>
        ) : null}
      </div>
      {toolbar}
      <div id={panel?.id} role={panel ? 'tabpanel' : undefined} aria-label={panel?.label}>
        {items.length === 0 && empty !== undefined ? (
          empty
        ) : (
          <ul ref={list} className={LIST_CLASSES}>
            {items.map((item, index) => (
              <li key={itemKey(item)} className={cn('shrink-0 snap-start', ITEM_WIDTHS[size])}>
                {children(item, index)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** A rail that is on its way: a title and cards of the size the real ones will have, so nothing moves when they arrive. */
export function RailSkeleton({
  size = 'standard',
  tone = 'dark',
  count = 6,
  bare = false,
  className,
}: {
  size?: RailSize;
  tone?: 'light' | 'dark';
  count?: number;
  /** Only the cards, for a rail whose title is already there. */
  bare?: boolean;
  className?: string;
}) {
  const { t } = useTranslation('common');

  return (
    <div role="status" aria-label={t('state.loading')} className={cn('flex flex-col gap-5', className)}>
      {bare ? null : <Skeleton tone={tone} className="h-8 w-56 max-w-[60%]" />}
      <div className={cn(LIST_LAYOUT, 'overflow-hidden')}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className={cn('flex shrink-0 flex-col gap-3', ITEM_WIDTHS[size])}>
            <Skeleton tone={tone} className={cn('w-full', SKELETON_SHAPES[size])} />
            {size === 'standard' ? (
              <>
                <Skeleton tone={tone} className="h-5 w-3/4" />
                <Skeleton tone={tone} className="h-4 w-1/2" />
              </>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
