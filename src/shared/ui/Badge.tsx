import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

export type BadgeTone = 'neutral' | 'green' | 'gold' | 'red' | 'amber' | 'onDeep' | 'live';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-mist text-ink',
  green: 'bg-primary text-white',
  gold: 'bg-gold-soft text-deep border border-gold/50',
  red: 'bg-danger-soft text-danger',
  amber: 'bg-warning-soft text-warning',
  onDeep: 'border border-gold/50 text-gold',
  live: 'bg-live text-white',
};

export interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', icon, children, className }: BadgeProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold leading-6', toneClasses[tone], className)}>
      {tone === 'live' ? <span aria-hidden="true" className="size-2 rounded-full bg-white animate-pulse" /> : icon}
      {children}
    </span>
  );
}
