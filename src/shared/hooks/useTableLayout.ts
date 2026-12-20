import { useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export type TableLayout = 'table' | 'cards';

export interface TableLayoutState {
  frameRef: RefObject<HTMLDivElement | null>;
  tableRef: RefObject<HTMLTableElement | null>;
  layout: TableLayout;
}

const TOLERANCE_PX = 1;

export function useTableLayout(active: boolean): TableLayoutState {
  const frameRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [layout, setLayout] = useState<TableLayout>('table');

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const table = tableRef.current;

    if (!active || !frame || !table) {
      return;
    }

    const measure = () => {
      const available = frame.clientWidth;
      const needed = table.offsetWidth;

      setLayout(available > 0 && needed > available + TOLERANCE_PX ? 'cards' : 'table');
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(table);

    return () => observer.disconnect();
  }, [active]);

  return { frameRef, tableRef, layout };
}
