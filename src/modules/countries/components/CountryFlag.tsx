import { Globe } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@/shared/utils/cn';

interface CountryFlagProps {
  /** ISO 3166-1 alpha-2 code. */
  code: string;
  className?: string;
  /** The first flags of a page are asked for at once; the rest wait until they are near the screen. */
  eager?: boolean;
}

/**
 * The flag of a country. It is decoration beside the name of the country, so assistive technology skips it.
 * A territory the flag set does not know shows a globe instead of a broken picture.
 */
export function CountryFlag({ code, className, eager = false }: CountryFlagProps) {
  const [missing, setMissing] = useState(false);
  const file = code.toLowerCase();
  const frame = cn('inline-block aspect-[4/3] w-7 shrink-0 overflow-hidden rounded-sm bg-mist ring-1 ring-black/10', className);

  if (missing || !/^[a-z]{2}$/.test(file)) {
    return (
      <span aria-hidden="true" className={cn(frame, 'grid place-items-center text-ink-muted')}>
        <Globe className="size-3/5" />
      </span>
    );
  }

  return (
    <img
      src={`${import.meta.env.BASE_URL}flags/${file}.svg`}
      alt=""
      width={28}
      height={21}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn(frame, 'object-cover')}
      onError={() => setMissing(true)}
    />
  );
}
