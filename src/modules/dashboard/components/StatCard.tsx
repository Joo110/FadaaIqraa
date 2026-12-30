import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';

export interface StatDetail {
  label: string;
  value: number;
}

export interface StatCardProps {
  title: string;
  value: number;
  icon: ReactNode;
  details: StatDetail[];
  to?: string;
}

export function StatCard({ title, value, icon, details, to }: StatCardProps) {
  const format = useFormatters();

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-ink-muted">{title}</h3>
          <p className="text-4xl font-bold leading-tight text-primary">{format.number(value)}</p>
        </div>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-gold">{icon}</span>
      </div>
      <dl className="flex flex-col gap-1.5 border-t border-line pt-3">
        {details.map((detail) => (
          <div key={detail.label} className="flex items-center justify-between gap-3 text-base">
            <dt className="text-ink-muted">{detail.label}</dt>
            <dd className="font-bold text-ink">{format.number(detail.value)}</dd>
          </div>
        ))}
      </dl>
    </>
  );

  const classes = 'flex h-full flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card';

  return to ? (
    <Link to={to} className={cn(classes, 'transition-shadow hover:border-gold hover:shadow-raised')}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

export interface MeterRow {
  key: string;
  label: string;
  value: number;
  to?: string;
}

export function MeterList({ rows, emptyLabel }: { rows: MeterRow[]; emptyLabel: string }) {
  const format = useFormatters();
  const max = Math.max(0, ...rows.map((row) => row.value));

  if (max === 0) {
    return <p className="text-base text-ink-muted">{emptyLabel}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const percent = Math.round((row.value / max) * 100);
        const label = row.to ? (
          <Link to={row.to} className="font-semibold text-primary hover:underline">
            {row.label}
          </Link>
        ) : (
          <span className="font-semibold text-ink">{row.label}</span>
        );

        return (
          <li key={row.key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-base">
              {label}
              <span className="font-bold text-ink">{format.number(row.value)}</span>
            </div>
            <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-mist">
              <div className="h-full rounded-full bg-linear-to-r from-primary to-gold rtl:bg-linear-to-l" style={{ width: `${percent}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
