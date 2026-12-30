import type { ReactNode } from 'react';

import { Seo } from '@/shared/components/Seo';
import { Breadcrumbs } from '@/shared/ui/Navigation';
import type { BreadcrumbItem } from '@/shared/ui/Navigation';
import { cn } from '@/shared/utils/cn';

import { useAdminTrail } from './AdminTrail';

export interface AdminPageProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** Dashboard › section for a section's own page, dashboard › section › page for a page inside it. */
function useBreadcrumbItems(title: string): BreadcrumbItem[] {
  const trail = useAdminTrail();

  if (!trail?.section) {
    return [];
  }

  return trail.nested ? [trail.home, trail.section, { label: title }] : [trail.home, { label: trail.section.label }];
}

export function AdminPage({ title, description, actions, children }: AdminPageProps) {
  const breadcrumbs = useBreadcrumbItems(title);

  return (
    <div className="flex flex-col gap-6">
      <Seo title={title} noIndex />
      {breadcrumbs.length > 0 ? <Breadcrumbs items={breadcrumbs} className="-mb-2" /> : null}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-bold text-primary sm:text-3xl">{title}</h1>
          <div className="gold-rule" />
          {description ? <p className="max-w-3xl text-base text-ink-muted sm:text-lg">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function AdminToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card lg:flex-row lg:flex-wrap lg:items-end', className)}>{children}</div>;
}

export function AdminCard({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6', className)}>
      {title || action ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title ? <h2 className="text-xl font-bold text-primary">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function DetailList({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm font-semibold text-ink-muted">{item.label}</dt>
          <dd className="min-w-0 break-words text-base text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
