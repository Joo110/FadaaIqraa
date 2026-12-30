import { Search, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { cn } from '@/shared/utils/cn';

export interface SearchInputProps {
  value: string;
  onSearch: (value: string) => void;
  label: string;
  placeholder?: string;
  tone?: 'light' | 'dark';
  delayMs?: number;
  className?: string;
}

export function SearchInput({ value, onSearch, label, placeholder, tone = 'light', delayMs = 350, className }: SearchInputProps) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState(value);
  const debounced = useDebouncedValue(text, delayMs);

  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    const normalized = debounced.trim();

    if (normalized !== value) {
      onSearch(normalized);
    }
  }, [debounced, value, onSearch]);

  return (
    <div className={cn('relative w-full', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className={cn('pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2', tone === 'dark' ? 'text-gold' : 'text-primary')}
      />
      <input
        id={id}
        type="search"
        value={text}
        placeholder={placeholder ?? label}
        onChange={(event) => setText(event.target.value)}
        className={cn(
          'bidi-auto h-12 w-full rounded-full border ps-12 pe-12 text-base transition-colors focus:outline-none focus:ring-3 focus:ring-gold/35',
          '[&::-webkit-search-cancel-button]:appearance-none',
          tone === 'dark'
            ? 'border-white/20 bg-white/10 text-white placeholder:text-on-deep-muted focus:border-gold'
            : 'border-line bg-surface text-ink placeholder:text-ink-muted/70 hover:border-primary/40 focus:border-primary',
        )}
      />
      {text ? (
        <button
          type="button"
          aria-label={t('actions.clear')}
          onClick={() => setText('')}
          className={cn(
            'absolute end-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full',
            tone === 'dark' ? 'text-white hover:bg-white/10' : 'text-ink-muted hover:bg-mist',
          )}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
