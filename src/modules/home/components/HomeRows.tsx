import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ContentCard } from '@/modules/content/components/ContentCard';
import { IconButton } from '@/shared/ui/Button';
import { SectionHeading } from '@/shared/ui/SectionHeading';

import type { HomeRow } from '../types/home.types';

/** How much of the row one press of an arrow moves: a little under a screenful, so the last card stays as a landmark. */
const PAGE_FRACTION = 0.9;

/**
 * One row: a title and a single line of cards that moves sideways. Phones and trackpads swipe it; the arrows are for
 * everyone else, and appear only when the row holds more than fits. Tabbing through the cards scrolls it as well.
 */
function Row({ row }: { row: HomeRow }) {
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

      setRoom({ back: position > 4, forward: position < furthest - 4 });
    };

    measure();
    element.addEventListener('scroll', measure, { passive: true });

    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;

    observer?.observe(element);

    return () => {
      element.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [row.items.length]);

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
    <section aria-label={row.title} className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <SectionHeading tone="dark" title={row.title} className="min-w-0 flex-1" />
        {room.back || room.forward ? (
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <IconButton tone="dark" label={`${t('pagination.previous')}: ${row.title}`} disabled={!room.back} onClick={() => move(-1)}>
              <ChevronRight aria-hidden="true" className="size-6 ltr:rotate-180" />
            </IconButton>
            <IconButton tone="dark" label={`${t('pagination.next')}: ${row.title}`} disabled={!room.forward} onClick={() => move(1)}>
              <ChevronLeft aria-hidden="true" className="size-6 ltr:rotate-180" />
            </IconButton>
          </div>
        ) : null}
      </div>
      <ul
        ref={list}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto scrollbar-none px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:gap-5 sm:px-0"
      >
        {row.items.map((item) => (
          <li
            key={item.id}
            // One card and a glimpse of the next on a phone; two, three, then four whole cards as the screen widens.
            className="w-[78%] max-w-80 shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] sm:max-w-none lg:w-[calc((100%-2.5rem)/3)] xl:w-[calc((100%-3.75rem)/4)]"
          >
            <ContentCard item={item} tone="dark" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The rows an administrator added to the home page, in the order of the dashboard.
 * The API sends only rows that have something to show, so nothing here is ever an empty frame.
 */
export function HomeRows({ rows }: { rows: HomeRow[] }) {
  const shown = rows.filter((row) => row.items.length > 0);

  if (shown.length === 0) {
    return null;
  }

  return (
    <div className="bg-deep pb-12 sm:pb-16">
      <div className="container-page flex flex-col gap-12">
        {shown.map((row) => (
          <Row key={row.id} row={row} />
        ))}
      </div>
    </div>
  );
}
