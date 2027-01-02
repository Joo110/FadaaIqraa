import { BadgeCheck } from 'lucide-react';

import { cn } from '@/shared/utils/cn';

/**
 * The check mark beside a name the administration verified. The label is read out and shown as a tooltip, so the
 * mark is never a picture without words.
 */
export function VerifiedMark({ label, className }: { label: string; className?: string }) {
  return (
    <span title={label} className={cn('inline-flex shrink-0 align-middle text-gold', className)}>
      <BadgeCheck aria-hidden="true" className="size-full" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
