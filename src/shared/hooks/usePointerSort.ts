import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

interface Drag {
  index: number;
  pointerId: number;
  /** Where the pointer took hold, measured from the top of the list. */
  grabbed: number;
  /** Top and height of every line when the drag began, measured from the top of the list. */
  tops: number[];
  heights: number[];
  gap: number;
  /** How far the held line has travelled, and the place it would take if it were let go now. */
  delta: number;
  over: number;
}

export interface PointerSort {
  /** The line that is being dragged, or `null`. */
  dragging: number | null;
  listRef: (node: HTMLElement | null) => void;
  itemRef: (index: number) => (node: HTMLElement | null) => void;
  /** What a line looks like while a drag is on: the held one follows the pointer, the others make room. */
  itemStyle: (index: number) => CSSProperties | undefined;
  /** Spread on the handle of a line. The arrow keys move the line as well. */
  handleProps: (index: number) => {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
    style: CSSProperties;
  };
}

/** How close to the edge of the window the pointer starts the page scrolling, and how fast. */
const EDGE = 72;
const SCROLL_STEP = 14;

function placeFor(drag: Drag, delta: number): number {
  const centre = (drag.tops[drag.index] ?? 0) + (drag.heights[drag.index] ?? 0) / 2 + delta;
  let over = drag.index;

  for (let line = drag.index + 1; line < drag.tops.length; line += 1) {
    if (centre > (drag.tops[line] ?? 0) + (drag.heights[line] ?? 0) / 2) {
      over = line;
    }
  }

  for (let line = drag.index - 1; line >= 0; line -= 1) {
    if (centre < (drag.tops[line] ?? 0) + (drag.heights[line] ?? 0) / 2) {
      over = line;
    }
  }

  return over;
}

/**
 * Reordering a vertical list by dragging a handle, with a mouse, a finger or a pen. It needs no library: the handle
 * captures the pointer, the held line follows it and the lines it passes move aside, and `onMove` is called once
 * when the line is let go somewhere else. Positions are measured from the top of the list, so the page may scroll
 * during the drag, by itself near the edges of the window included.
 */
export function usePointerSort(count: number, onMove: (from: number, to: number) => void, disabled = false): PointerSort {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const list = useRef<HTMLElement | null>(null);
  const items = useRef<(HTMLElement | null)[]>([]);
  const pointerY = useRef(0);
  const frame = useRef<number | null>(null);

  const update = useCallback((next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  const follow = useCallback(() => {
    const current = dragRef.current;
    const node = list.current;

    if (!current || !node) {
      return;
    }

    const delta = pointerY.current - node.getBoundingClientRect().top - current.grabbed;

    update({ ...current, delta, over: placeFor(current, delta) });
  }, [update]);

  const stopScrolling = useCallback(() => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  }, []);

  const scrollNearEdges = useCallback(() => {
    stopScrolling();

    const step = () => {
      if (!dragRef.current) {
        frame.current = null;

        return;
      }

      const y = pointerY.current;
      const amount = y < EDGE ? -SCROLL_STEP : y > window.innerHeight - EDGE ? SCROLL_STEP : 0;

      if (amount !== 0) {
        const before = window.scrollY;

        window.scrollBy(0, amount);

        if (window.scrollY !== before) {
          follow();
        }
      }

      frame.current = requestAnimationFrame(step);
    };

    frame.current = requestAnimationFrame(step);
  }, [follow, stopScrolling]);

  const finish = useCallback(
    (commit: boolean) => {
      const current = dragRef.current;

      stopScrolling();
      update(null);

      if (commit && current && current.over !== current.index) {
        onMove(current.index, current.over);
      }
    },
    [onMove, stopScrolling, update],
  );

  useEffect(() => stopScrolling, [stopScrolling]);

  // Escape puts the line back where it was.
  useEffect(() => {
    if (!drag) {
      return undefined;
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        finish(false);
      }
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [drag, finish]);

  const handleProps = useCallback<PointerSort['handleProps']>(
    (index) => ({
      style: { touchAction: 'none' },
      onPointerDown: (event) => {
        const node = list.current;

        if (disabled || !node || event.button !== 0 || count < 2) {
          return;
        }

        const origin = node.getBoundingClientRect().top;
        const rects = Array.from({ length: count }, (_, line) => items.current[line]?.getBoundingClientRect() ?? null);

        if (rects.some((rect) => rect === null)) {
          return;
        }

        const tops = rects.map((rect) => (rect?.top ?? 0) - origin);
        const heights = rects.map((rect) => rect?.height ?? 0);

        event.preventDefault();
        // Without the capture the drag still works for as long as the pointer stays on the handle.
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pointerY.current = event.clientY;
        update({
          index,
          pointerId: event.pointerId,
          grabbed: event.clientY - origin,
          tops,
          heights,
          gap: count > 1 ? Math.max(0, (tops[1] ?? 0) - (tops[0] ?? 0) - (heights[0] ?? 0)) : 0,
          delta: 0,
          over: index,
        });
        scrollNearEdges();
      },
      onPointerMove: (event) => {
        if (dragRef.current?.pointerId !== event.pointerId) {
          return;
        }

        pointerY.current = event.clientY;
        follow();
      },
      onPointerUp: (event) => {
        if (dragRef.current?.pointerId === event.pointerId) {
          finish(true);
        }
      },
      onPointerCancel: (event) => {
        if (dragRef.current?.pointerId === event.pointerId) {
          finish(false);
        }
      },
      onKeyDown: (event) => {
        if (disabled || dragRef.current) {
          return;
        }

        const target = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : null;

        if (target !== null && target >= 0 && target < count) {
          event.preventDefault();
          onMove(index, target);
        }
      },
    }),
    [count, disabled, finish, follow, onMove, scrollNearEdges, update],
  );

  const itemStyle = useCallback(
    (index: number): CSSProperties | undefined => {
      if (!drag) {
        return undefined;
      }

      if (index === drag.index) {
        return { transform: `translateY(${drag.delta}px)`, position: 'relative', zIndex: 20 };
      }

      const room = (drag.heights[drag.index] ?? 0) + drag.gap;

      if (drag.over > drag.index && index > drag.index && index <= drag.over) {
        return { transform: `translateY(${-room}px)` };
      }

      if (drag.over < drag.index && index >= drag.over && index < drag.index) {
        return { transform: `translateY(${room}px)` };
      }

      return { transform: 'translateY(0)' };
    },
    [drag],
  );

  return {
    dragging: drag?.index ?? null,
    listRef: useCallback((node: HTMLElement | null) => {
      list.current = node;
    }, []),
    itemRef: useCallback(
      (index: number) => (node: HTMLElement | null) => {
        items.current[index] = node;
      },
      [],
    ),
    itemStyle,
    handleProps,
  };
}

/** The list with one entry moved from a place to another. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const ordered = [...items];
  const [entry] = ordered.splice(from, 1);

  if (entry === undefined || to < 0 || to >= items.length) {
    return [...items];
  }

  ordered.splice(to, 0, entry);

  return ordered;
}
