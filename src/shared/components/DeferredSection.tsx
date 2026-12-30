import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

/** Sections already drawn in this session. They are drawn at once when the page is opened again, so the scroll position can be restored. */
const revealed = new Set<string>();

const waiting: Array<() => void> = [];
let scheduled = false;

function revealNext(): void {
  scheduled = false;
  waiting.shift()?.();

  if (waiting.length > 0) {
    schedule();
  }
}

/** Draws the waiting sections one at a time while the browser is idle, and only after the page has finished loading. */
function schedule(): void {
  if (scheduled) {
    return;
  }

  scheduled = true;

  const whenIdle = () => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(revealNext, { timeout: 2500 });
    } else {
      window.setTimeout(revealNext, 250);
    }
  };

  if (document.readyState === 'complete') {
    whenIdle();
  } else {
    window.addEventListener('load', whenIdle, { once: true });
  }
}

export interface DeferredSectionProps {
  /** Identifies the section within the session. */
  id: string;
  /** Classes of the space held free until the section is drawn: its rough height and its background. */
  placeholderClassName?: string;
  children: ReactNode;
}

/**
 * Keeps a section below the first screen out of the first render.
 *
 * The section is drawn as soon as the visitor scrolls near it, and otherwise a moment after the page has loaded,
 * while the browser has nothing else to do. Whatever it shows, asks the server for or downloads therefore never
 * competes with the first screen, and yet the whole page is there shortly afterwards for the keyboard, for screen
 * readers and for searching in the page.
 */
export function DeferredSection({ id, placeholderClassName, children }: DeferredSectionProps) {
  const [visible, setVisible] = useState(() => typeof IntersectionObserver !== 'function' || revealed.has(id));
  const placeholder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = placeholder.current;

    if (visible || !element) {
      return undefined;
    }

    const reveal = () => {
      revealed.add(id);
      setVisible(true);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          reveal();
        }
      },
      { rootMargin: '800px 0px' },
    );

    observer.observe(element);
    waiting.push(reveal);
    schedule();

    return () => {
      observer.disconnect();
      const index = waiting.indexOf(reveal);

      if (index >= 0) {
        waiting.splice(index, 1);
      }
    };
  }, [id, visible]);

  if (visible) {
    return <>{children}</>;
  }

  return <div ref={placeholder} aria-hidden="true" className={cn('min-h-96', placeholderClassName)} />;
}
