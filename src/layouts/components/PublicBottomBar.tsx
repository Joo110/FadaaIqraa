import { Compass, House, LibraryBig, Menu, Radio } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

import type { NavKey, PublicNavItem } from './usePublicNavigation';

const ITEM_CLASSES = 'flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs font-semibold transition-colors';

/**
 * The bar at the bottom of a phone: the four places a visitor goes most, under the thumb, and the way into the
 * whole menu. Wider screens have the menu row instead.
 */
export function PublicBottomBar({ items, onMore, moreOpen }: { items: PublicNavItem[]; onMore: () => void; moreOpen: boolean }) {
  const { t } = useTranslation('navigation');
  const byKey = new Map(items.map((item) => [item.key, item]));
  const active = (...keys: NavKey[]) => keys.some((key) => byKey.get(key)?.active);

  const links: Array<{ key: string; label: string; to: string; icon: LucideIcon; active: boolean; live?: boolean }> = [
    { key: 'home', label: t('main.home'), to: '/', icon: House, active: active('home') },
    { key: 'discover', label: t('main.discover'), to: '/discover', icon: Compass, active: active('discover', 'documentaries') },
    { key: 'live', label: t('main.live'), to: '/live', icon: Radio, active: active('live'), live: true },
    // The first page of the library: what the member is in the middle of and the way to every list they keep.
    { key: 'myLibrary', label: t('main.myLibrary'), to: '/account/library', icon: LibraryBig, active: active('myLibrary') },
  ];

  return (
    <nav
      aria-label={t('bottomBar.label')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/25 bg-deep/95 pb-[env(safe-area-inset-bottom)] text-white backdrop-blur md:hidden"
    >
      <ul className="flex h-16 items-stretch">
        {links.map((link) => (
          <li key={link.key} className="flex min-w-0 flex-1">
            <Link to={link.to} aria-current={link.active ? 'page' : undefined} className={cn(ITEM_CLASSES, link.active ? 'text-gold' : 'text-on-deep-muted hover:text-white')}>
              <link.icon aria-hidden="true" className={cn('size-6', link.live && !link.active && 'text-live')} />
              <span className="max-w-full truncate">{link.label}</span>
            </Link>
          </li>
        ))}
        <li className="flex min-w-0 flex-1">
          <button type="button" aria-expanded={moreOpen} onClick={onMore} className={cn(ITEM_CLASSES, 'text-on-deep-muted hover:text-white')}>
            <Menu aria-hidden="true" className="size-6" />
            <span className="max-w-full truncate">{t('main.more')}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
