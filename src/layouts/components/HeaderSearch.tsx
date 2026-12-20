import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

export function HeaderSearch({ className }: { className?: string }) {
  const { t } = useTranslation(['navigation', 'common']);
  const id = useId();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const onSearchPage = location.pathname === '/search';
  const currentTerm = onSearchPage ? (searchParams.get('q') ?? '') : '';
  const [term, setTerm] = useState(currentTerm);

  useEffect(() => {
    setTerm(currentTerm);
  }, [currentTerm]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = term.trim();
    void navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
  };

  return (
    <form role="search" onSubmit={handleSubmit} className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {t('common:search.placeholder')}
      </label>
      <input
        id={id}
        type="search"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        placeholder={t('common:search.placeholder')}
        className="bidi-auto h-10 w-full rounded-full border border-white/20 bg-white/10 ps-4 pe-11 text-base text-white placeholder:text-on-deep-muted focus:border-gold focus:outline-none focus:ring-3 focus:ring-gold/35 [&::-webkit-search-cancel-button]:appearance-none"
      />
      <button
        type="submit"
        aria-label={t('main.search')}
        className="absolute end-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-gold transition-colors hover:bg-white/15"
      >
        <Search aria-hidden="true" className="size-5" />
      </button>
    </form>
  );
}
