import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

export interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  tone?: 'light' | 'dark';
  as?: 'h1' | 'h2' | 'h3';
  action?: { label: string; to: string };
  className?: string;
}

export function SectionHeading({ title, subtitle, icon, tone = 'light', as: Heading = 'h2', action, className }: SectionHeadingProps) {
  const dark = tone === 'dark';

  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="flex min-w-0 flex-col gap-2">
        <Heading className={cn('flex items-center gap-3 font-bold', Heading === 'h1' ? 'text-3xl sm:text-4xl lg:text-5xl' : 'text-2xl sm:text-3xl', dark ? 'text-white' : 'text-primary')}>
          {icon ? <span className="shrink-0 text-gold">{icon}</span> : null}
          {title}
        </Heading>
        <div className="gold-rule" />
        {subtitle ? <p className={cn('max-w-3xl text-lg', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>{subtitle}</p> : null}
      </div>
      {action ? (
        <Link
          to={action.to}
          className={cn(
            // max-w-full: a long label in some language wraps inside the row instead of pushing the page sideways.
            'inline-flex max-w-full shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-base font-semibold transition-colors',
            dark ? 'text-gold hover:bg-white/10' : 'text-primary hover:bg-mist',
          )}
        >
          {action.label}
          <ChevronRight aria-hidden="true" className="size-5 rtl:rotate-180" />
        </Link>
      ) : null}
    </div>
  );
}
