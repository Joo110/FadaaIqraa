import type { SocialPlatform } from '../types/station.types';

/** Brand names are written the same in every language; only the plain website link has a translated label. */
export const PLATFORM_NAMES: Readonly<Record<Exclude<SocialPlatform, 'Website'>, string>> = {
  YouTube: 'YouTube',
  X: 'X',
  Facebook: 'Facebook',
  Instagram: 'Instagram',
  Telegram: 'Telegram',
  WhatsApp: 'WhatsApp',
  TikTok: 'TikTok',
};
