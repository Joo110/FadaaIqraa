import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { moved, usePointerSort } from './usePointerSort';

const LINE = 60;
const GAP = 12;

/** Lines of 60 px with 12 px between them, in a list whose top edge is 100 px down the window. */
function mockLayout(listTop = 100) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const index = this.getAttribute('data-index');
    const top = index === null ? listTop : listTop + Number(index) * (LINE + GAP);
    const height = index === null ? 0 : LINE;

    return { top, bottom: top + height, left: 0, right: 300, width: 300, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
  });
}

function List({ initial, onOrder, disabled = false }: { initial: string[]; onOrder: (order: string[]) => void; disabled?: boolean }) {
  const [items, setItems] = useState(initial);

  const sort = usePointerSort(
    items.length,
    (from, to) => {
      const next = moved(items, from, to);

      setItems(next);
      onOrder(next);
    },
    disabled,
  );

  return (
    <ol ref={sort.listRef}>
      {items.map((item, index) => (
        <li key={item} ref={sort.itemRef(index)} data-index={index} data-testid={`line-${item}`} data-held={sort.dragging === index} style={sort.itemStyle(index)}>
          <button type="button" aria-label={`move ${item}`} {...sort.handleProps(index)} />
          {item}
        </li>
      ))}
    </ol>
  );
}

function grab(name: string, clientY: number) {
  fireEvent.pointerDown(screen.getByRole('button', { name: `move ${name}` }), { pointerId: 1, button: 0, clientY });
}

function drag(name: string, clientY: number) {
  fireEvent.pointerMove(screen.getByRole('button', { name: `move ${name}` }), { pointerId: 1, clientY });
}

function drop(name: string, clientY: number) {
  fireEvent.pointerUp(screen.getByRole('button', { name: `move ${name}` }), { pointerId: 1, clientY });
}

describe('moved', () => {
  it('puts one entry in another place and keeps the order of the others', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moved(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moved(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'b', 'c']);
  });

  it('leaves the list alone when the place does not exist', () => {
    expect(moved(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
    expect(moved(['a', 'b'], 4, 0)).toEqual(['a', 'b']);
  });
});

describe('reordering a list by dragging', () => {
  beforeEach(() => {
    mockLayout();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('moves the held line with the pointer and makes room where it would land', () => {
    const onOrder = vi.fn();
    render(<List initial={['a', 'b', 'c', 'd']} onOrder={onOrder} />);

    // Line a starts 100 px down; the pointer takes it 30 px below its top edge.
    grab('a', 130);
    expect(screen.getByTestId('line-a')).toHaveAttribute('data-held', 'true');

    // 100 px down: its centre is past the centre of b and not yet past the centre of c.
    drag('a', 230);

    expect(screen.getByTestId('line-a').style.transform).toBe('translateY(100px)');
    expect(screen.getByTestId('line-b').style.transform).toBe(`translateY(${-(LINE + GAP)}px)`);
    expect(screen.getByTestId('line-c').style.transform).toBe('translateY(0px)');
    expect(onOrder).not.toHaveBeenCalled();

    drag('a', 300);
    expect(screen.getByTestId('line-c').style.transform).toBe(`translateY(${-(LINE + GAP)}px)`);

    drop('a', 300);

    expect(onOrder).toHaveBeenCalledTimes(1);
    expect(onOrder).toHaveBeenCalledWith(['b', 'c', 'a', 'd']);
    // Nothing is left shifted once the line is let go.
    expect(screen.getByTestId('line-a').style.transform).toBe('');
    expect(screen.getByTestId('line-a')).toHaveAttribute('data-held', 'false');
  });

  it('moves a line upwards as well', () => {
    const onOrder = vi.fn();
    render(<List initial={['a', 'b', 'c', 'd']} onOrder={onOrder} />);

    // Line d starts 316 px down.
    grab('d', 340);
    drag('d', 190);

    expect(screen.getByTestId('line-b').style.transform).toBe(`translateY(${LINE + GAP}px)`);
    expect(screen.getByTestId('line-c').style.transform).toBe(`translateY(${LINE + GAP}px)`);
    expect(screen.getByTestId('line-a').style.transform).toBe('translateY(0px)');

    drop('d', 190);

    expect(onOrder).toHaveBeenCalledWith(['a', 'd', 'b', 'c']);
  });

  it('changes nothing when the line is let go where it was, when the drag is cancelled, or on Escape', () => {
    const onOrder = vi.fn();
    render(<List initial={['a', 'b', 'c']} onOrder={onOrder} />);

    grab('a', 130);
    drag('a', 140);
    drop('a', 140);

    grab('a', 130);
    drag('a', 300);
    fireEvent.pointerCancel(screen.getByRole('button', { name: 'move a' }), { pointerId: 1 });
    expect(screen.getByTestId('line-a')).toHaveAttribute('data-held', 'false');

    grab('a', 130);
    drag('a', 300);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('line-a')).toHaveAttribute('data-held', 'false');
    // The pointer is still down; letting it go now is not a drop.
    drop('a', 300);

    expect(onOrder).not.toHaveBeenCalled();
  });

  it('follows the list when the page scrolls under a pointer that stays still', () => {
    const onOrder = vi.fn();
    render(<List initial={['a', 'b', 'c', 'd']} onOrder={onOrder} />);

    grab('a', 130);
    // The page scrolled 100 px: the list is now at the top of the window, the pointer did not move.
    vi.restoreAllMocks();
    mockLayout(0);
    drag('a', 130);

    expect(screen.getByTestId('line-a').style.transform).toBe('translateY(100px)');

    drop('a', 130);
    expect(onOrder).toHaveBeenCalledWith(['b', 'a', 'c', 'd']);
  });

  it('ignores another pointer, another mouse button, and everything while it is switched off', () => {
    const onOrder = vi.fn();
    const { unmount } = render(<List initial={['a', 'b', 'c']} onOrder={onOrder} />);

    fireEvent.pointerDown(screen.getByRole('button', { name: 'move a' }), { pointerId: 1, button: 2, clientY: 130 });
    expect(screen.getByTestId('line-a')).toHaveAttribute('data-held', 'false');

    grab('a', 130);
    fireEvent.pointerMove(screen.getByRole('button', { name: 'move a' }), { pointerId: 7, clientY: 300 });
    expect(screen.getByTestId('line-a').style.transform).toBe('translateY(0px)');
    fireEvent.pointerUp(screen.getByRole('button', { name: 'move a' }), { pointerId: 7, clientY: 300 });
    expect(screen.getByTestId('line-a')).toHaveAttribute('data-held', 'true');
    drop('a', 130);
    unmount();

    render(<List initial={['a', 'b', 'c']} onOrder={onOrder} disabled />);
    grab('a', 130);
    drag('a', 300);
    drop('a', 300);
    fireEvent.keyDown(screen.getByRole('button', { name: 'move a' }), { key: 'ArrowDown' });

    expect(onOrder).not.toHaveBeenCalled();
  });

  it('moves a line with the arrow keys on its handle, and stops at the ends', () => {
    const onOrder = vi.fn();
    render(<List initial={['a', 'b', 'c']} onOrder={onOrder} />);

    fireEvent.keyDown(screen.getByRole('button', { name: 'move a' }), { key: 'ArrowUp' });
    expect(onOrder).not.toHaveBeenCalled();

    act(() => {
      fireEvent.keyDown(screen.getByRole('button', { name: 'move a' }), { key: 'ArrowDown' });
    });
    expect(onOrder).toHaveBeenLastCalledWith(['b', 'a', 'c']);

    act(() => {
      fireEvent.keyDown(screen.getByRole('button', { name: 'move a' }), { key: 'ArrowDown' });
    });
    expect(onOrder).toHaveBeenLastCalledWith(['b', 'c', 'a']);

    fireEvent.keyDown(screen.getByRole('button', { name: 'move a' }), { key: 'ArrowDown' });
    expect(onOrder).toHaveBeenCalledTimes(2);
  });
});
