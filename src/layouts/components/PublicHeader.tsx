import { ChevronDown, Compass, Menu, Radio, Search, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { usePlatformIdentity } from '@/modules/platform/hooks/usePlatform';
import { BrandLogo } from '@/shared/components/BrandLogo';
import { LanguageSelector } from '@/shared/components/LanguageSelector';
import { ThemeSelector } from '@/shared/components/ThemeSelector';
import { IconButton } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

import { HeaderNotifications } from './HeaderNotifications';
import { HeaderSearch } from './HeaderSearch';
import { MORE_KEY, entriesThatYield } from './menuFit';
import { PublicBottomBar } from './PublicBottomBar';
import { usePublicNavigation } from './usePublicNavigation';
import type { PublicNavItem, PublicNavLink } from './usePublicNavigation';
import { UserMenu } from './UserMenu';

function MobileMenu({ open, onClose, items }: { open: boolean; onClose: () => void; items: PublicNavItem[] }) {
  const { t } = useTranslation(['navigation', 'common']);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={t('common:a11y.mainNavigation')}
      className="my-0 ms-0 me-auto h-dvh max-h-dvh w-[min(88vw,24rem)]"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          onClose();
        }
      }}
    >
      {open ? (
        <div className="flex h-full flex-col overflow-y-auto bg-deep text-white">
          <div className="flex items-center justify-between gap-3 border-b border-gold/20 px-4 py-3">
            <BrandLogo />
            <IconButton label={t('common:a11y.closeMenu')} tone="dark" onClick={onClose}>
              <X aria-hidden="true" className="size-6" />
            </IconButton>
          </div>
          <nav aria-label={t('common:a11y.mainNavigation')} className="flex flex-col gap-1 p-4">
            {items.map((item) =>
              item.links ? (
                // A group: its name as a heading, its pages under it.
                <section key={item.key} aria-label={item.label} className="mt-3 flex flex-col gap-1 border-t border-white/10 pt-3">
                  <h2 className="px-4 pb-1 text-sm font-bold text-gold-on-primary">{item.label}</h2>
                  {item.links.map((link) => (
                    <Link
                      key={link.key}
                      to={link.to}
                      aria-current={link.active ? 'page' : undefined}
                      onClick={onClose}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-4 py-2.5 text-base font-semibold transition-colors',
                        link.active ? 'bg-gold text-deep' : 'text-white hover:bg-white/10',
                      )}
                    >
                      <link.icon aria-hidden="true" className={cn('size-5 shrink-0', link.active ? 'text-deep' : 'text-gold')} />
                      {link.label}
                    </Link>
                  ))}
                </section>
              ) : (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={item.active ? 'page' : undefined}
                  onClick={onClose}
                  className={cn(
                    'flex items-center gap-2 rounded-xl px-4 py-3 text-lg font-semibold transition-colors',
                    item.active ? 'bg-gold text-deep' : 'text-white hover:bg-white/10',
                  )}
                >
                  {item.key === 'live' ? <Radio aria-hidden="true" className={cn('size-5', item.active ? 'text-deep' : 'text-live')} /> : null}
                  {item.label}
                </Link>
              ),
            )}
            <div className="mt-3 border-t border-white/10 pt-3">
              <Link to="/search" onClick={onClose} className="flex items-center gap-2 rounded-xl px-4 py-3 text-lg font-semibold text-white hover:bg-white/10">
                <Search aria-hidden="true" className="size-5 text-gold" />
                {t('main.search')}
              </Link>
            </div>
          </nav>
          <div className="mt-auto flex flex-col gap-3 p-4">
            <ThemeSelector variant="inline" />
            <LanguageSelector variant="inline" onChanged={onClose} />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

const ENTRY_CLASSES = 'relative flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-base font-semibold transition-colors 2xl:px-4';

/** An entry of the row: one of the menu, or the one that holds those that did not fit. */
type MenuEntry = Omit<PublicNavItem, 'key'> & { key: string };

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();

/**
 * Which entries do not fit in the row. Their widths are read from a hidden copy of the row (the ruler), so the
 * answer does not depend on what is shown at the moment; it is taken again when the row or a word changes size.
 *
 * The widths are read when the browser reports them, not while React is putting the page into the document. Asking
 * for a width at that moment makes the browser lay out the whole new page on the spot, a second time on top of the
 * layout it does anyway before it paints: on a slow phone that was a fifth of a second before the first picture of
 * every page, for a row a phone does not even show. A resize observer reports after the browser has laid the page
 * out by itself and before it paints, so reading there costs nothing, and the row is corrected within the same
 * frame: the visitor never sees entries that do not fit. Where the row is not displayed nothing is reported at all.
 */
function useYieldingEntries(items: PublicNavItem[], row: RefObject<HTMLElement | null>, ruler: RefObject<HTMLElement | null>): ReadonlySet<string> {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(NOTHING_HIDDEN);
  const signature = items.map((item) => `${item.key}:${item.label}`).join('|');

  useLayoutEffect(() => {
    const rowElement = row.current;
    const rulerElement = ruler.current;

    if (!rowElement || !rulerElement) {
      return undefined;
    }

    const keys = signature.split('|').map((entry) => entry.slice(0, entry.indexOf(':')));

    const measure = () => {
      const cells = Array.from(rulerElement.children) as HTMLElement[];
      const widths = new Map(cells.map((cell) => [cell.dataset.key ?? '', cell.getBoundingClientRect().width]));
      const gap = Number.parseFloat(window.getComputedStyle(rulerElement).columnGap) || 0;

      return entriesThatYield(keys, widths, gap, rowElement.clientWidth);
    };

    const apply = (next: ReadonlySet<string>) => {
      setHidden((current) => (current.size === next.size && [...next].every((key) => current.has(key)) ? current : next));
    };

    if (typeof ResizeObserver !== 'function') {
      // No observer (a test without a layout, a very old browser): measured once, as soon as the row is there.
      apply(measure());

      return undefined;
    }

    // The first report comes with the first layout of the row; later ones when the row or a word changes size, as
    // the words do when the fonts arrive. The change is rendered at once, so that it is part of the same frame.
    const observer = new ResizeObserver(() => {
      const next = measure();

      flushSync(() => apply(next));
    });

    observer.observe(rowElement);
    Array.from(rulerElement.children).forEach((cell) => observer.observe(cell));

    return () => observer.disconnect();
  }, [signature, row, ruler]);

  return hidden;
}

/** How long the pointer may be away from an open panel before it closes: enough to cross the gap to it. */
const CLOSE_DELAY_MS = 160;

/**
 * A menu entry that opens a panel of links. It opens under the pointer and on a press, so it works with a mouse,
 * a finger and a keyboard alike; Escape closes it and gives the focus back to the entry.
 */
function MegaEntry({ item, open, onOpen, onClose }: { item: MenuEntry; open: boolean; onOpen: () => void; onClose: () => void }) {
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  // Set while the panel is open because the pointer came over the entry: the press that follows is not a wish to close it.
  const openedByPointer = useRef(false);
  // Set when the visitor closed the panel with the pointer still over the entry: it stays closed until the pointer has left.
  const closedOnPurpose = useRef(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const closeSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(onClose, CLOSE_DELAY_MS);
  };

  const stay = () => window.clearTimeout(timer.current);

  const closeNow = () => {
    closedOnPurpose.current = true;
    onClose();
  };

  return (
    <li
      className="shrink-0"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') {
          closedOnPurpose.current = false;
          stay();
        }
      }}
      // The panel opens when the pointer moves over the entry, not when the entry comes to lie under a pointer that is
      // at rest: after a page change the menu can move under the pointer, and that is not a wish to open anything.
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse' && !open && !closedOnPurpose.current) {
          openedByPointer.current = true;
          onOpen();
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') {
          openedByPointer.current = false;
          closedOnPurpose.current = false;
          closeSoon();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onClose();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          closeNow();
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (open && openedByPointer.current) {
            openedByPointer.current = false;

            return;
          }

          if (open) {
            closeNow();
          } else {
            onOpen();
          }
        }}
        className={cn(ENTRY_CLASSES, item.active || open ? 'bg-gold/8 text-gold' : 'text-white hover:bg-white/10 hover:text-gold')}
      >
        {item.label}
        <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      <div id={panelId} hidden={!open} className="absolute inset-x-0 top-full z-50 border-y border-gold/25 bg-deep shadow-raised">
        <div className="container-page py-6">
          <ul aria-label={item.label} className="grid gap-2 lg:grid-cols-3 2xl:grid-cols-5">
            {(item.links ?? []).map((link) => (
              <li key={link.key}>
                <Link
                  to={link.to}
                  aria-current={link.active ? 'page' : undefined}
                  onClick={closeNow}
                  className={cn(
                    'flex h-full items-start gap-3 rounded-2xl border p-4 transition-colors',
                    link.active ? 'border-gold/70 bg-white/5' : 'border-transparent hover:border-gold/40 hover:bg-white/5',
                  )}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-gold">
                    <link.icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1 self-center">
                    <span className="text-base font-bold text-white">{link.label}</span>
                    {link.description ? <span className="text-sm leading-6 text-on-deep-muted">{link.description}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

export function PublicHeader() {
  const { t } = useTranslation(['navigation', 'common']);
  const items = usePublicNavigation();
  const identity = usePlatformIdentity();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<string | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLUListElement>(null);
  const yielding = useYieldingEntries(items, row, ruler);
  const moreLabel = t('main.more');

  // The entries of the row: those that fit, and one more that opens the others when some did not.
  const entries = useMemo<MenuEntry[]>(() => {
    const kept = items.filter((item) => !yielding.has(item.key));
    const held = items.filter((item) => yielding.has(item.key));

    if (held.length === 0) {
      return kept;
    }

    const links = held.flatMap<PublicNavLink>((item) => item.links ?? [{ key: item.key, label: item.label, description: '', to: item.to, icon: item.icon ?? Compass, active: item.active }]);
    const more: MenuEntry = { key: MORE_KEY, label: moreLabel, to: links[0]?.to ?? '/', active: held.some((item) => item.active), links };
    const last = kept.at(-1);

    // The personal library keeps its place at the end of the row.
    return last?.key === 'myLibrary' ? [...kept.slice(0, -1), more, last] : [...kept, more];
  }, [items, yielding, moreLabel]);

  useEffect(() => {
    setMenuOpen(false);
    setPanel(null);
  }, [location.pathname, location.search]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gold/25 bg-deep/95 text-white backdrop-blur">
        <div className="container-page flex h-18 items-center justify-between gap-3 sm:gap-4">
          <BrandLogo customLogoUrl={identity.logoDarkUrl} />

          <HeaderSearch className="hidden min-w-0 max-w-md flex-1 lg:block" />

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/live"
              className="hidden h-10 items-center gap-2 rounded-full border border-live/60 px-3 text-sm font-semibold text-white transition-colors hover:bg-live/20 md:inline-flex"
            >
              <span aria-hidden="true" className="size-2 rounded-full bg-live animate-pulse" />
              {t('main.live')}
            </Link>
            <Link
              to="/search"
              aria-label={t('main.search')}
              title={t('main.search')}
              className="inline-flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 max-sm:hidden lg:hidden"
            >
              <Search aria-hidden="true" className="size-5" />
            </Link>
            <ThemeSelector className="max-sm:hidden" />
            <LanguageSelector />
            <HeaderNotifications />
            <UserMenu />
            <IconButton label={t('common:a11y.openMenu')} tone="dark" className="xl:hidden" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
              <Menu aria-hidden="true" className="size-6" />
            </IconButton>
          </div>
        </div>

        <nav aria-label={t('common:a11y.mainNavigation')} className="relative hidden border-t border-white/10 xl:block">
          <div className="container-page">
            {/* The ruler: every entry at its natural width, out of sight, so that the row knows what fits. */}
            <ul ref={ruler} aria-hidden="true" className="invisible absolute start-0 top-0 flex h-0 w-0 gap-1 overflow-hidden">
              {[...items, { key: MORE_KEY, label: moreLabel, links: [] }].map((item) => (
                <li key={item.key} data-key={item.key} className="shrink-0">
                  <span className={ENTRY_CLASSES}>
                    {item.label}
                    {item.links ? <ChevronDown className="size-4" /> : null}
                  </span>
                </li>
              ))}
            </ul>
            <div ref={row}>
              <ul className="mx-auto flex h-12 w-fit max-w-full items-center gap-1">
                {entries.map((item) =>
                  item.links ? (
                    <MegaEntry key={item.key} item={item} open={panel === item.key} onOpen={() => setPanel(item.key)} onClose={() => setPanel((current) => (current === item.key ? null : current))} />
                  ) : (
                    <li key={item.key} className="shrink-0">
                      <Link
                        to={item.to}
                        aria-current={item.active ? 'page' : undefined}
                        className={cn(ENTRY_CLASSES, item.active ? 'bg-gold/8 text-gold' : 'text-white hover:bg-white/10 hover:text-gold')}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </div>
          </div>
        </nav>
        <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} items={items} />
      </header>
      <PublicBottomBar items={items} onMore={() => setMenuOpen(true)} moreOpen={menuOpen} />
    </>
  );
}
