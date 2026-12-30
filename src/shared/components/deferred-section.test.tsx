import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeferredSection } from './DeferredSection';

type Notify = (entries: Array<{ isIntersecting: boolean }>) => void;

/** Stands in for the browser: remembers who is being watched and lets the test say "this one is near the screen". */
function installObserver() {
  const watchers = new Map<Element, Notify>();

  class FakeObserver {
    private readonly notify: Notify;

    constructor(notify: Notify) {
      this.notify = notify;
    }

    observe(element: Element) {
      watchers.set(element, this.notify);
    }

    disconnect() {
      for (const [element, notify] of watchers) {
        if (notify === this.notify) {
          watchers.delete(element);
        }
      }
    }
  }

  vi.stubGlobal('IntersectionObserver', FakeObserver);

  return {
    scrollNear(element: Element) {
      act(() => watchers.get(element)?.([{ isIntersecting: true }]));
    },
  };
}

/** Collects the idle callbacks so the test decides when the browser "has time". */
function installIdleQueue() {
  const callbacks: Array<() => void> = [];
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => callbacks.push(callback));

  return {
    runNext() {
      act(() => callbacks.shift()?.());
    },
    /** Lets every pending callback run, so the next test starts with nothing scheduled. */
    drain() {
      while (callbacks.length > 0) {
        act(() => callbacks.shift()?.());
      }
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sections below the first screen', () => {
  it('are drawn at once where the browser cannot tell what is near the screen', () => {
    render(
      <DeferredSection id="test.plain">
        <p>محتوى القسم</p>
      </DeferredSection>,
    );

    expect(screen.getByText('محتوى القسم')).toBeInTheDocument();
  });

  it('hold their place until the visitor scrolls near them', () => {
    const observer = installObserver();
    const idle = installIdleQueue();
    const view = render(
      <DeferredSection id="test.scroll" placeholderClassName="bg-deep">
        <p>محتوى القسم</p>
      </DeferredSection>,
    );

    const placeholder = view.container.firstElementChild as HTMLElement;
    expect(screen.queryByText('محتوى القسم')).not.toBeInTheDocument();
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(placeholder).toHaveClass('min-h-96', 'bg-deep');

    observer.scrollNear(placeholder);

    expect(screen.getByText('محتوى القسم')).toBeInTheDocument();
    idle.drain();
  });

  it('are drawn one after the other while the browser is idle, even without scrolling', () => {
    installObserver();
    const idle = installIdleQueue();
    render(
      <>
        <DeferredSection id="test.idle.first">
          <p>القسم الأول</p>
        </DeferredSection>
        <DeferredSection id="test.idle.second">
          <p>القسم الثاني</p>
        </DeferredSection>
      </>,
    );

    expect(screen.queryByText('القسم الأول')).not.toBeInTheDocument();

    idle.runNext();
    expect(screen.getByText('القسم الأول')).toBeInTheDocument();
    expect(screen.queryByText('القسم الثاني')).not.toBeInTheDocument();

    idle.runNext();
    expect(screen.getByText('القسم الثاني')).toBeInTheDocument();
    idle.drain();
  });

  it('are drawn immediately when the page is opened again, so the scroll position can be restored', () => {
    const observer = installObserver();
    const idle = installIdleQueue();
    const first = render(
      <DeferredSection id="test.again">
        <p>محتوى القسم</p>
      </DeferredSection>,
    );

    observer.scrollNear(first.container.firstElementChild as HTMLElement);
    first.unmount();
    idle.drain();

    render(
      <DeferredSection id="test.again">
        <p>محتوى القسم</p>
      </DeferredSection>,
    );

    expect(screen.getByText('محتوى القسم')).toBeInTheDocument();
  });
});
