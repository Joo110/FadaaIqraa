import type { HeroBanner } from '../types/home.types';

/** What stood at the top of the home page: banners in one of their two layouts, or the hero of a site without banners. */
export type HeroKind = 'Cinematic' | 'Split' | 'none';

/** The key `public/boot.js` writes as well, when the home answer it asked for arrives. */
export const HERO_MEMORY_KEY = 'fadaa-iqraa.home.hero';

/**
 * What stood at the top of the home page the last time this browser opened it, or `null` on a first visit.
 *
 * The page uses it for the moment before the home answer is there: a site with cinematic banners holds their height
 * free instead of showing the taller hero of a site without banners, which would move the page when it is replaced.
 */
export function readLastHero(): HeroKind | null {
  try {
    const stored = window.localStorage.getItem(HERO_MEMORY_KEY);

    return stored === 'Cinematic' || stored === 'Split' || stored === 'none' ? stored : null;
  } catch {
    return null;
  }
}

export function rememberHero(banners: readonly HeroBanner[] | undefined): void {
  const first = banners?.[0];

  try {
    window.localStorage.setItem(HERO_MEMORY_KEY, first ? (first.layout === 'Cinematic' ? 'Cinematic' : 'Split') : 'none');
  } catch {
    // Without storage the next visit starts as a first one.
  }
}
