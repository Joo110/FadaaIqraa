import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

export function FormSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className="mb-3 text-lg font-bold text-primary">{title}</legend>
      <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>
    </fieldset>
  );
}

export function FormNotice({ children, tone = 'warning', className }: { children: ReactNode; tone?: 'warning' | 'info'; className?: string }) {
  return (
    <p
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-xl border p-4 text-base',
        tone === 'warning' ? 'border-warning/30 bg-warning-soft text-warning' : 'border-line bg-mist/60 text-ink',
        className,
      )}
    >
      {tone === 'info' ? <Info aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" /> : <TriangleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />}
      <span>{children}</span>
    </p>
  );
}
