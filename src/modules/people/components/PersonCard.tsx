import { Mic, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { CountryLabel } from '@/modules/countries';
import { HighlightedText } from '@/shared/components/Highlight';
import { AvatarArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';

import type { PersonRef, PersonSummary, PersonType } from '../types/people.types';

const TYPE_ICONS: Partial<Record<PersonType, LucideIcon>> = {
  Presenter: Mic,
  Reciter: Mic,
};

export function personTypeIcon(type: PersonType): LucideIcon {
  return TYPE_ICONS[type] ?? UserRound;
}

interface PersonPhotoProps {
  photoUrl: string | null;
  type: PersonType;
  className?: string;
  priority?: ImagePriority;
  sizes?: string;
}

/** The round picture of a profile. A profile without a picture shows an emblem instead of an empty circle. */
export function PersonPhoto({ photoUrl, type, className, priority, sizes = '160px' }: PersonPhotoProps) {
  const Icon = personTypeIcon(type);

  return (
    <SmartImage
      src={photoUrl}
      alt=""
      priority={priority}
      sizes={sizes}
      className={cn('aspect-square shrink-0 overflow-hidden rounded-full border border-gold/40', className)}
      fallback={<AvatarArt icon={Icon} />}
    />
  );
}

export interface PersonCardProps {
  person: PersonSummary;
  tone?: 'light' | 'dark';
  imagePriority?: ImagePriority;
}

export function PersonCard({ person, tone = 'light', imagePriority }: PersonCardProps) {
  const { t } = useTranslation(['directory', 'common']);
  const format = useFormatters();
  const dark = tone === 'dark';

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col items-center gap-3 rounded-2xl border p-5 text-center transition-all',
        dark ? 'border-gold/30 bg-deep-raised hover:border-gold' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <PersonPhoto photoUrl={person.photoUrl} type={person.type} priority={imagePriority} className="w-28" />
      <h3 className={cn('flex items-center justify-center gap-1.5 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
        <Link to={`/scholars/${person.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
          <bdi>
            <HighlightedText text={person.name} />
          </bdi>
        </Link>
        {person.isVerified ? <VerifiedMark label={t('common:badges.verified')} className="size-5" /> : null}
      </h3>
      <p className={cn('text-sm font-semibold', dark ? 'text-gold' : 'text-ink-muted')}>{t(`common:enums.personType.${person.type}`)}</p>
      {person.specialization ? <p className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>{person.specialization}</p> : null}
      <div className={cn('mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-1 text-sm', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
        {person.countryCode ? <CountryLabel code={person.countryCode} flagClassName="w-5" /> : null}
        {person.contentCount > 0 ? <span>{t('people.card.content', { formatted: format.number(person.contentCount) })}</span> : null}
      </div>
    </article>
  );
}

export function PersonGrid({ people, tone = 'light', leading = false }: { people: PersonSummary[]; tone?: 'light' | 'dark'; leading?: boolean }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {people.map((person, index) => (
        <li key={person.id}>
          <PersonCard person={person} tone={tone} imagePriority={leadingImagePriority(index, leading)} />
        </li>
      ))}
    </ul>
  );
}

/**
 * The people named on a piece of content, a series or a podcast: small links to their profiles. A profile the
 * directory does not show (the dashboard still lists it) is named without a link.
 */
export function PersonChips({ people, label, tone = 'light', className }: { people: readonly PersonRef[] | undefined; label: string; tone?: 'light' | 'dark'; className?: string }) {
  const { t } = useTranslation('common');

  if (!people || people.length === 0) {
    return null;
  }

  const dark = tone === 'dark';
  const chip = cn(
    'inline-flex items-center gap-2 rounded-full border py-1 pe-3 ps-1 text-base font-semibold transition-colors',
    dark ? 'border-white/20 text-white hover:border-gold' : 'border-line bg-surface text-ink hover:border-primary',
  );

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <span className={cn('text-sm font-semibold', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>{label}</span>
      <ul className="flex flex-wrap gap-2">
        {people.map((person) => {
          const content = (
            <>
              <PersonPhoto photoUrl={person.photoUrl} type={person.type} className="w-8" sizes="32px" />
              <bdi>{person.name}</bdi>
              {person.isVerified ? <VerifiedMark label={t('badges.verified')} className="size-4" /> : null}
            </>
          );

          return (
            <li key={person.id}>
              {person.isPublished === false ? (
                <span className={chip}>{content}</span>
              ) : (
                <Link to={`/scholars/${person.slug}`} className={chip}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
