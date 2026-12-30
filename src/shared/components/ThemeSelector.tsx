import { Check, Monitor, Moon, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { THEME_PREFERENCES, useTheme } from '@/shared/theme/theme';
import type { ThemePreference } from '@/shared/theme/theme';
import { DropdownMenu } from '@/shared/ui/DropdownMenu';
import { cn } from '@/shared/utils/cn';

const ICONS: Record<ThemePreference, LucideIcon> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

export interface ThemeSelectorProps {
  /** `dark` on the green header, `light` on a light bar. */
  tone?: 'dark' | 'light';
  /** `menu` is a button that opens the three choices; `inline` shows them side by side. */
  variant?: 'menu' | 'inline';
  className?: string;
}

/** Lets the visitor choose the light theme, the dark theme, or the one of their device. */
export function ThemeSelector({ tone = 'dark', variant = 'menu', className }: ThemeSelectorProps) {
  const { t } = useTranslation();
  const { preference, theme, setPreference } = useTheme();

  if (variant === 'inline') {
    return (
      <div role="radiogroup" aria-label={t('theme.label')} className={cn('grid grid-cols-3 gap-1 rounded-2xl border border-white/15 bg-white/5 p-1', className)}>
        {THEME_PREFERENCES.map((option) => {
          const Icon = ICONS[option];
          const selected = option === preference;

          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPreference(option)}
              className={cn(
                'flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-sm font-semibold leading-tight transition-colors',
                selected ? 'bg-gold text-deep' : 'text-white hover:bg-white/10',
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
              {t(`theme.${option}`)}
            </button>
          );
        })}
      </div>
    );
  }

  const Current = theme === 'dark' ? Moon : Sun;

  return (
    <div className={className}>
      <DropdownMenu
        label={t('theme.label')}
        align="end"
        triggerClassName={cn(
          'inline-flex size-10 items-center justify-center rounded-full transition-colors',
          tone === 'dark' ? 'text-white hover:bg-white/10' : 'border border-line bg-surface text-primary hover:border-primary',
        )}
        trigger={<Current aria-hidden="true" className="size-5" />}
        items={THEME_PREFERENCES.map((option) => {
          const Icon = ICONS[option];

          return {
            key: option,
            label: t(`theme.${option}`),
            icon: <Icon aria-hidden="true" className="size-5 text-primary" />,
            selected: option === preference,
            onSelect: () => setPreference(option),
          };
        })}
        selectedIcon={<Check aria-hidden="true" className="ms-auto size-5 text-primary" />}
      />
    </div>
  );
}
