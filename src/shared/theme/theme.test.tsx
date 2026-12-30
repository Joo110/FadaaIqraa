import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { changeLanguage, i18n } from '@/i18n/config';
import { ThemeSelector } from '@/shared/components/ThemeSelector';

import { applyTheme, readThemePreference, resolveTheme, setThemePreference } from './theme';

const STORAGE_KEY = 'fadaa-iqraa.theme';

function renderSelector(variant: 'menu' | 'inline' = 'menu') {
  return render(
    <MemoryRouter>
      <I18nextProvider i18n={i18n}>
        <ThemeSelector variant={variant} />
      </I18nextProvider>
    </MemoryRouter>,
  );
}

function deviceThemeIs(theme: 'light' | 'dark') {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: theme === 'dark' && query.includes('dark'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem(STORAGE_KEY);
  applyTheme();
});

describe('light and dark themes', () => {
  it('follows the device until the visitor chooses', () => {
    expect(readThemePreference()).toBe('system');

    deviceThemeIs('dark');
    applyTheme();
    expect(document.documentElement.dataset.theme).toBe('dark');

    deviceThemeIs('light');
    applyTheme();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('keeps an explicit choice whatever the device says', () => {
    deviceThemeIs('dark');
    setThemePreference('light');

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(resolveTheme('system')).toBe('dark');
  });

  it('ignores a stored value it does not know', () => {
    window.localStorage.setItem(STORAGE_KEY, 'sepia');
    expect(readThemePreference()).toBe('system');
  });

  it('switches from the menu, remembers the choice and marks it as chosen', async () => {
    const user = userEvent.setup();
    renderSelector();

    await user.click(screen.getByRole('button', { name: 'المظهر' }));
    expect(screen.getByRole('menuitemradio', { name: 'حسب النظام' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('menuitemradio', { name: 'داكن' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'المظهر' }));
    expect(screen.getByRole('menuitemradio', { name: 'داكن' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('menuitemradio', { name: 'حسب النظام' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('offers the three choices side by side in the mobile menu, in the language of the interface', async () => {
    const user = userEvent.setup();
    await changeLanguage('en');
    renderSelector('inline');

    const group = screen.getByRole('radiogroup', { name: 'Appearance' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
