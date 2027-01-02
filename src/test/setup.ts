import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';

import { i18n } from '@/i18n/config';
import { resetLanguageRegistry } from '@/i18n/languages';
import { sessionStore } from '@/modules/authentication';
import { configureAuthHandlers } from '@/shared/api';

if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
}

if (typeof HTMLDialogElement.prototype.close !== 'function') {
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}

window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
HTMLMediaElement.prototype.load = vi.fn();
HTMLMediaElement.prototype.pause = vi.fn();
HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());

// The dictionaries of the dashboard, of the countries and people pages, of the member's pages and of the themed
// pages are loaded on demand; the tests have them from the start so that they stay independent of the order in
// which pages are opened.
beforeAll(async () => {
  await i18n.loadNamespaces(['admin', 'directory', 'member', 'hubs']);
});

beforeEach(async () => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  sessionStore.reset();
  configureAuthHandlers(null);
  // Languages a previous test registered, as if the server had added them, do not leak into the next test.
  resetLanguageRegistry();

  if (i18n.language !== 'ar') {
    await i18n.changeLanguage('ar');
    window.localStorage.clear();
  }
});

afterEach(() => {
  cleanup();
});
