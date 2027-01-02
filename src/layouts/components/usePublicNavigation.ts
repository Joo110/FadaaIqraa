import {
  BookOpen,
  CalendarDays,
  CircleHelp,
  Clock,
  Clapperboard,
  Compass,
  Globe2,
  GraduationCap,
  Headphones,
  Heart,
  History,
  House,
  Landmark,
  LayoutGrid,
  LibraryBig,
  Lightbulb,
  ListVideo,
  MessageCircleQuestion,
  MonitorPlay,
  MoonStar,
  Play,
  Podcast,
  Radio,
  Rss,
  School,
  ScrollText,
  ShieldCheck,
  Smile,
  TvMinimal,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { useActiveHubs } from '@/modules/hubs/hooks/useHubs';
import { useKnownStationsByNumber } from '@/modules/stations/hooks/useStations';

export const STATION_SHORTCUTS = {
  quran: { number: 2, path: '/quran' },
  sunnah: { number: 5, path: '/sunnah' },
  children: { number: 14, path: '/children' },
} as const;

export type StationShortcutKey = keyof typeof STATION_SHORTCUTS;

/** The entries of the main menu, in their order. `discover`, `knowledge`, `world` and `myLibrary` open a panel of links. */
export type NavKey = 'home' | 'discover' | 'documentaries' | 'quran' | 'knowledge' | 'live' | 'podcasts' | 'channels' | 'world' | 'myLibrary';

/** One link inside the panel of a menu entry. */
export interface PublicNavLink {
  key: string;
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
  active: boolean;
}

export interface PublicNavItem {
  key: NavKey;
  label: string;
  /** Where the entry itself leads; an entry with a panel leads to the first page of its group. */
  to: string;
  active: boolean;
  /** The picture of a plain entry, for where it is listed as a card: the panel of the entries that did not fit in the row. */
  icon?: LucideIcon;
  /** The links of the panel. An entry without them is a plain link. */
  links?: PublicNavLink[];
}

const DOCUMENTARIES_PATH = '/discover?type=Documentary';

function isWithin(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function usePublicNavigation(): PublicNavItem[] {
  const { t } = useTranslation('navigation');
  const { pathname, search } = useLocation();
  const stationsByNumber = useKnownStationsByNumber();
  // The themed pages that have something to show; the others are not linked from anywhere.
  const { keys: hubs } = useActiveHubs();

  return useMemo(() => {
    const shortcutPath = (key: StationShortcutKey): { to: string; active: boolean } => {
      const definition = STATION_SHORTCUTS[key];
      const station = stationsByNumber.get(definition.number);
      // Without the station at hand the link goes to the shortcut address, which finds the station and opens it.
      const to = station ? `/stations/${station.slug}` : definition.path;

      return { to, active: pathname === to || pathname === definition.path };
    };

    const link = (key: string, label: string, description: string, to: string, icon: LucideIcon, active = isWithin(pathname, to)): PublicNavLink => ({
      key,
      label,
      description,
      to,
      icon,
      active,
    });

    const documentaries = pathname === '/discover' && new URLSearchParams(search).get('type') === 'Documentary';
    const quran = shortcutPath('quran');
    const sunnah = shortcutPath('sunnah');
    const children = shortcutPath('children');

    const discover: PublicNavLink[] = [
      link('discover', t('menu.discover.title'), t('menu.discover.hint'), '/discover', Compass, pathname === '/discover' && !documentaries),
      // While the season lasts, its page is the first thing under "discover".
      ...(hubs.has('ramadan') ? [link('ramadan', t('main.ramadan'), t('menu.ramadan.hint'), '/ramadan', MoonStar)] : []),
      link('watch', t('main.watch'), t('menu.watch.hint'), '/watch', Play),
      link('series', t('main.series'), t('menu.series.hint'), '/series', MonitorPlay),
      link('listen', t('main.listen'), t('menu.listen.hint'), '/listen', Headphones),
      link('events', t('main.events'), t('menu.events.hint'), '/events', CalendarDays),
      // The page for children and the family takes the place of the children's channel once it has sections.
      hubs.has('family')
        ? link('family', t('main.family'), t('menu.family.hint'), '/family', Smile)
        : link('children', t('main.children'), t('menu.children.hint'), children.to, Smile, children.active),
    ];

    const knowledge: PublicNavLink[] = [
      ...(hubs.has('knowledge') ? [link('knowledgeHub', t('menu.knowledgeHub.title'), t('menu.knowledgeHub.hint'), '/knowledge', Lightbulb)] : []),
      ...(hubs.has('hajj') ? [link('hajj', t('main.hajj'), t('menu.hajj.hint'), '/hajj', Landmark)] : []),
      link('sunnah', t('main.sunnah'), t('menu.sunnah.hint'), sunnah.to, ScrollText, sunnah.active),
      link('academies', t('main.academies'), t('menu.academies.hint'), '/academies', School),
      link('learn', t('main.learn'), t('menu.learn.hint'), '/learn', GraduationCap, isWithin(pathname, '/learn') || isWithin(pathname, '/courses')),
      link('library', t('main.library'), t('menu.library.hint'), '/library', BookOpen),
      link('questions', t('main.questions'), t('menu.questions.hint'), '/questions', MessageCircleQuestion),
    ];

    // Countries and scholars share one entry, so the row stays short enough for every language.
    const world: PublicNavLink[] = [
      link('countries', t('main.countries'), t('menu.countries.hint'), '/countries', Globe2),
      link('scholars', t('main.scholars'), t('menu.scholars.hint'), '/scholars', UsersRound),
      link('representatives', t('main.representatives'), t('menu.representatives.hint'), '/representatives', ShieldCheck),
    ];

    const myLibrary: PublicNavLink[] = [
      link('libraryHome', t('account.library'), t('menu.libraryHome.hint'), '/account/library', LayoutGrid),
      link('favorites', t('account.favorites'), t('menu.favorites.hint'), '/account/favorites', Heart),
      link('watchLater', t('account.watchLater'), t('menu.watchLater.hint'), '/account/watch-later', Clock),
      link('history', t('account.history'), t('menu.history.hint'), '/account/history', History),
      link('playlists', t('account.playlists'), t('menu.playlists.hint'), '/account/playlists', ListVideo),
      link('following', t('account.following'), t('menu.following.hint'), '/account/following', Rss),
      link('people', t('account.people'), t('menu.people.hint'), '/account/people', UserRoundCheck),
      link('myCourses', t('account.myCourses'), t('menu.myCourses.hint'), '/account/courses', LibraryBig),
      link('myQuestions', t('account.myQuestions'), t('menu.myQuestions.hint'), '/account/questions', CircleHelp),
    ];

    const group = (key: NavKey, links: PublicNavLink[]): PublicNavItem => ({
      key,
      label: t(`main.${key}`),
      to: links[0]?.to ?? '/',
      active: links.some((entry) => entry.active),
      links,
    });

    return [
      { key: 'home', label: t('main.home'), to: '/', active: pathname === '/', icon: House },
      group('discover', discover),
      { key: 'documentaries', label: t('main.documentaries'), to: DOCUMENTARIES_PATH, active: documentaries, icon: Clapperboard },
      // The Quran page once it has surahs or sections; the Quran channel until then.
      hubs.has('quran')
        ? { key: 'quran', label: t('main.quran'), to: '/quran', active: isWithin(pathname, '/quran') || quran.active, icon: BookOpen }
        : { key: 'quran', label: t('main.quran'), to: quran.to, active: quran.active, icon: BookOpen },
      group('knowledge', knowledge),
      { key: 'live', label: t('main.live'), to: '/live', active: isWithin(pathname, '/live'), icon: Radio },
      { key: 'podcasts', label: t('main.podcasts'), to: '/podcasts', active: isWithin(pathname, '/podcasts') || isWithin(pathname, '/episodes'), icon: Podcast },
      { key: 'channels', label: t('main.channels'), to: '/stations', active: pathname === '/stations', icon: TvMinimal },
      group('world', world),
      group('myLibrary', myLibrary),
    ];
  }, [t, pathname, search, stationsByNumber, hubs]);
}
