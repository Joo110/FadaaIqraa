import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { SearchBox } from '@/modules/search/components/SearchBox';

/** The search box of the site header: it offers titles while the visitor types and opens the results page on Enter. */
export function HeaderSearch({ className }: { className?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentTerm = location.pathname === '/search' ? (searchParams.get('q') ?? '') : '';

  return <SearchBox value={currentTerm} onSearch={(query) => void navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search')} className={className} />;
}
