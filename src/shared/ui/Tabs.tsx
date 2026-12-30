import type { KeyboardEvent } from 'react';

import { cn } from '@/shared/utils/cn';

export interface TabItem<TId extends string = string> {
  id: TId;
  label: string;
}

export interface TabsProps<TId extends string = string> {
  label: string;
  tabs: TabItem<TId>[];
  value: TId;
  onChange: (id: TId) => void;
  tone?: 'light' | 'dark';
  className?: string;
}

export function Tabs<TId extends string = string>({ label, tabs, value, onChange, tone = 'light', className }: TabsProps<TId>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }

    const isRtl = document.documentElement.dir === 'rtl';
    const forward = (event.key === 'ArrowRight') !== isRtl;
    const currentIndex = tabs.findIndex((tab) => tab.id === value);
    const nextIndex = (currentIndex + (forward ? 1 : -1) + tabs.length) % tabs.length;
    const next = tabs[nextIndex];

    if (next) {
      event.preventDefault();
      onChange(next.id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn('flex gap-2 overflow-x-auto scrollbar-none pb-1', className)}
    >
      {tabs.map((tab) => {
        const selected = tab.id === value;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={cn(
              'shrink-0 rounded-full border px-5 py-2 text-base font-semibold transition-colors',
              tone === 'dark'
                ? selected
                  ? 'border-gold bg-gold text-deep'
                  : 'border-white/20 text-white hover:border-gold hover:text-gold'
                : selected
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-surface text-primary hover:border-primary',
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
