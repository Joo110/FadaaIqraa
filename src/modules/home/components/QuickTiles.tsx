import { BookOpen, CircleHelp, GraduationCap, Headphones, LibraryBig, Radio, ScrollText, Smile } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

type TileKey = 'live' | 'quran' | 'sunnah' | 'academies' | 'library' | 'listen' | 'children' | 'questions';

const TILES: ReadonlyArray<{ key: TileKey; to: string; icon: LucideIcon }> = [
  { key: 'live', to: '/live', icon: Radio },
  { key: 'quran', to: '/quran', icon: BookOpen },
  { key: 'sunnah', to: '/sunnah', icon: ScrollText },
  { key: 'academies', to: '/academies', icon: GraduationCap },
  { key: 'library', to: '/library', icon: LibraryBig },
  { key: 'listen', to: '/listen', icon: Headphones },
  { key: 'children', to: '/children', icon: Smile },
  { key: 'questions', to: '/questions', icon: CircleHelp },
];

export function QuickTiles() {
  const { t } = useTranslation(['home', 'navigation']);

  return (
    <nav aria-label={t('tiles.label')} className="relative bg-deep pb-8 sm:pb-10">
      {/* One line that is swiped on a phone, where two columns of eight tiles would fill a screen and a half. */}
      <ul className="container-page flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto scrollbar-none sm:grid sm:snap-none sm:grid-cols-4 sm:overflow-visible xl:grid-cols-8">
        {TILES.map(({ key, to, icon: Icon }) => (
          <li key={key} className="w-[27%] min-w-24 shrink-0 snap-start sm:w-auto sm:min-w-0">
            <Link
              to={to}
              className="group flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-gold/30 bg-deep-raised px-2 py-4 text-center transition-colors hover:border-gold hover:bg-primary sm:px-3 sm:py-5"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-white/5 text-gold transition-colors group-hover:bg-gold group-hover:text-deep">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <span className="text-sm font-bold text-white sm:text-base">{t(`navigation:main.${key}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
