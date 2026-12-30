import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useTableLayout } from '@/shared/hooks/useTableLayout';
import { cn } from '@/shared/utils/cn';

import { EmptyState, Skeleton } from './States';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  primary?: boolean;
}

export interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  actions?: (row: T) => ReactNode;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DataTable<T>({ caption, columns, rows, rowKey, actions, loading = false, emptyTitle, emptyDescription }: DataTableProps<T>) {
  const { t } = useTranslation();
  const hasRows = !loading && rows !== undefined && rows.length > 0;
  const { frameRef, tableRef, layout } = useTableLayout(hasRows);
  const showCards = layout === 'cards';

  if (loading || rows === undefined) {
    return (
      <div role="status" aria-label={t('state.loading')} className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle ?? t('state.empty')} description={emptyDescription} />;
  }

  const primaryColumn = columns.find((column) => column.primary) ?? columns[0];
  const secondaryColumns = columns.filter((column) => column !== primaryColumn);

  return (
    <div className="@container relative">
      <div
        ref={frameRef}
        aria-hidden={showCards || undefined}
        inert={showCards}
        className={cn('rounded-2xl border border-line bg-surface shadow-card', showCards ? 'invisible absolute inset-x-0 top-0 h-0 overflow-hidden' : 'overflow-x-auto')}
      >
        <table ref={tableRef} className="w-full border-collapse text-start">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-primary text-white">
              {columns.map((column) => (
                <th key={column.key} scope="col" className={cn('px-3 py-3.5 text-start text-base font-bold first:ps-5', column.primary && 'min-w-52', column.className)}>
                  {column.header}
                </th>
              ))}
              {actions ? (
                <th scope="col" className="px-3 py-3.5 pe-5 text-end text-base font-bold">
                  {t('fields.actions')}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className="border-t border-line align-middle odd:bg-surface even:bg-mist/45 hover:bg-gold-soft/40">
                {columns.map((column) => (
                  <td key={column.key} className={cn('px-3 py-3 text-base first:ps-5', column.className)}>
                    {column.cell(row)}
                  </td>
                ))}
                {actions ? (
                  <td className="px-3 py-2 pe-4">
                    <div className="flex items-center justify-end">{actions(row)}</div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCards ? (
        <ul aria-label={caption} className="grid gap-4 @3xl:grid-cols-2">
          {rows.map((row) => (
            <li key={rowKey(row)} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              {primaryColumn ? <div className="text-lg font-bold text-primary">{primaryColumn.cell(row)}</div> : null}
              <dl className="mt-3 flex flex-col gap-2">
                {secondaryColumns.map((column) => (
                  <div key={column.key} className="flex items-start justify-between gap-4 text-base">
                    <dt className="shrink-0 font-semibold text-ink-muted">{column.header}</dt>
                    <dd className="flex min-w-0 justify-end text-end">{column.cell(row)}</dd>
                  </div>
                ))}
              </dl>
              {actions ? <div className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-line pt-3">{actions(row)}</div> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
