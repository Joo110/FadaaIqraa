import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  to?: string;
  onSelect?: () => void;
  tone?: 'default' | 'danger';
  /** Set on the items of a menu that offers a choice; the chosen one is announced as checked. */
  selected?: boolean;
}

export interface DropdownMenuProps {
  label: string;
  trigger: ReactNode;
  items: MenuItem[];
  align?: 'start' | 'end';
  triggerClassName?: string;
  header?: ReactNode;
  /** Shown at the end of the chosen item of a menu that offers a choice. */
  selectedIcon?: ReactNode;
}

export function DropdownMenu({ label, trigger, items, align = 'end', triggerClassName, header, selectedIcon }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  const focusItem = (offset: number) => {
    const entries = Array.from(containerRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? []);
    const currentIndex = entries.findIndex((entry) => entry === document.activeElement);
    const nextIndex = (currentIndex + offset + entries.length) % entries.length;
    entries[nextIndex]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem(-1);
    }
  };

  const itemClasses = (tone: MenuItem['tone']) =>
    cn(
      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-base font-medium transition-colors',
      tone === 'danger' ? 'text-danger hover:bg-danger-soft' : 'text-ink hover:bg-mist',
    );

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={triggerClassName}
        onClick={() => setOpen((current) => !current)}
      >
        {trigger}
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className={cn(
            'absolute top-full z-50 mt-2 min-w-60 rounded-2xl border border-line bg-surface p-2 text-ink shadow-raised animate-rise',
            align === 'end' ? 'end-0' : 'start-0',
          )}
        >
          {header}
          {items.map((item) =>
            item.to ? (
              <Link key={item.key} to={item.to} role="menuitem" className={itemClasses(item.tone)} onClick={() => setOpen(false)}>
                {item.icon}
                {item.label}
              </Link>
            ) : (
              <button
                key={item.key}
                type="button"
                role={item.selected === undefined ? 'menuitem' : 'menuitemradio'}
                aria-checked={item.selected}
                className={itemClasses(item.tone)}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.icon}
                {item.label}
                {item.selected ? selectedIcon : null}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
