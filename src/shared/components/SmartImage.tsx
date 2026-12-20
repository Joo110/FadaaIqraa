import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

export interface SmartImageProps {
  src?: string | null;
  alt: string;
  fallback: ReactNode;
  className?: string;
  fit?: 'cover' | 'contain';
}

export function SmartImage({ src, alt, fallback, className, fit = 'cover' }: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={cn('absolute inset-0 size-full', fit === 'cover' ? 'object-cover' : 'object-contain p-3')}
        />
      ) : (
        <div className="absolute inset-0">{fallback}</div>
      )}
    </div>
  );
}
