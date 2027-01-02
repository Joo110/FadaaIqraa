import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

export interface PatternArtProps {
  icon?: ReactNode;
  caption?: string;
  tone?: 'deep' | 'primary' | 'mist';
  className?: string;
}

const toneClasses: Record<NonNullable<PatternArtProps['tone']>, string> = {
  deep: 'bg-linear-to-br from-primary to-deep text-gold',
  primary: 'bg-linear-to-br from-primary-soft to-primary text-gold',
  mist: 'bg-linear-to-br from-white to-mist text-primary',
};

export function PatternArt({ icon, caption, tone = 'deep', className }: PatternArtProps) {
  return (
    <div aria-hidden="true" className={cn('relative flex size-full items-center justify-center overflow-hidden', toneClasses[tone], className)}>
      <div className={cn('absolute inset-0', tone === 'mist' ? 'pattern-green opacity-40' : 'pattern-gold opacity-45')} />
      <div className="relative flex flex-col items-center gap-2">
        {icon}
        {caption ? <span className="text-3xl font-bold leading-none">{caption}</span> : null}
      </div>
    </div>
  );
}

/**
 * What stands in a round picture frame when a profile has no picture: the pattern of the brand and an emblem that
 * grows with the frame, from the chip beside a name to the portrait of a profile page.
 */
export function AvatarArt({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden="true" className="relative grid size-full place-items-center overflow-hidden bg-linear-to-br from-primary-soft to-primary text-gold">
      <span className="pattern-gold absolute inset-0 opacity-45" />
      <Icon className="relative size-[45%]" strokeWidth={1.5} />
    </span>
  );
}
