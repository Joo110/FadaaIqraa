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
    <nav aria-label={t('tiles.label')} className="relative bg-deep pb-10">
      <ul className="container-page grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {TILES.map(({ key, to, icon: Icon }) => (
          <li key={key}>
            <Link
              to={to}
              className="group flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-gold/30 bg-deep-raised px-3 py-5 text-center transition-colors hover:border-gold hover:bg-primary"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-white/5 text-gold transition-colors group-hover:bg-gold group-hover:text-deep">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <span className="text-base font-bold text-white">{t(`navigation:main.${key}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
