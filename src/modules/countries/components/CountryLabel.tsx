import { Link } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

import { useCountryNames } from '../hooks/useCountries';

import { CountryFlag } from './CountryFlag';

interface CountryLabelProps {
  code: string | null | undefined;
  /** Links to the page of the country when the platform shows it. */
  linked?: boolean;
  className?: string;
  flagClassName?: string;
}

/** The flag and the name of a country, for a code that came with a channel, a profile or a piece of content. */
export function CountryLabel({ code, linked = false, className, flagClassName }: CountryLabelProps) {
  const names = useCountryNames(Boolean(code));

  if (!code) {
    return null;
  }

  const country = names.find(code);
  const content = (
    <>
      <CountryFlag code={code} className={flagClassName} />
      <bdi>{names.nameOf(code)}</bdi>
    </>
  );

  if (linked && country) {
    return (
      <Link to={`/countries/${country.slug}`} className={cn('inline-flex items-center gap-2 hover:underline', className)}>
        {content}
      </Link>
    );
  }

  return <span className={cn('inline-flex items-center gap-2', className)}>{content}</span>;
}
