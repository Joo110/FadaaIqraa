import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

import { Button } from './Button';

type Tone = 'light' | 'dark';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount?: number;
  onPageChange: (page: number) => void;
  tone?: Tone;
  className?: string;
}

export function Pagination({ page, totalPages, totalCount, onPageChange, tone = 'light', className }: PaginationProps) {
  const { t } = useTranslation();

  if (totalPages <= 1 && totalCount === undefined) {
    return null;
  }

  const mutedText = tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted';

  return (
    <nav aria-label={t('pagination.label')} className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
      <p className={cn('text-base', mutedText)}>{totalCount !== undefined ? t('pagination.total', { count: totalCount }) : null}</p>
      {totalPages > 1 ? (
        <div className="flex items-center gap-3">
          <Button variant={tone === 'dark' ? 'outlineLight' : 'outline'} size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            {t('pagination.previous')}
          </Button>
          <span aria-current="page" className={cn('text-base font-semibold', tone === 'dark' ? 'text-white' : 'text-ink')}>
            {t('pagination.pageOf', { page, total: totalPages })}
          </span>
          <Button variant={tone === 'dark' ? 'outlineLight' : 'outline'} size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
            {t('pagination.next')}
          </Button>
        </div>
      ) : null}
    </nav>
  );
}

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items, tone = 'light', className }: { items: BreadcrumbItem[]; tone?: Tone; className?: string }) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('a11y.breadcrumb')} className={className}>
      <ol className={cn('flex flex-wrap items-center gap-1.5 text-sm font-medium', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted')}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
              {item.to && !isLast ? (
                <Link to={item.to} className={cn('rounded hover:underline', tone === 'dark' ? 'hover:text-gold' : 'hover:text-primary')}>
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined} className={cn(isLast && (tone === 'dark' ? 'text-white' : 'text-ink'))}>
                  {item.label}
                </span>
              )}
              {!isLast ? <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
