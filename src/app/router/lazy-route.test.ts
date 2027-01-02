import { afterEach, describe, expect, it, vi } from 'vitest';

import { i18n, loadTexts } from '@/i18n/config';

import { page } from './lazyRoute';
import type { LazyRoute } from './lazyRoute';

/** What the router does with a route of this kind when its address is opened. */
const open = (route: LazyRoute) => (route as () => Promise<unknown>)();

describe('a page that is fetched when its address is opened', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('asks for its texts together with the page, not after it', async () => {
    const asked: string[] = [];
    let release: (module: { Page: () => null }) => void = () => undefined;
    const texts = vi.spyOn(i18n, 'loadNamespaces').mockImplementation(async (namespaces) => {
      asked.push(`texts:${[namespaces].flat().join(',')}`);
    });
    const load = vi.fn(
      () =>
        new Promise<{ Page: () => null }>((resolve) => {
          asked.push('page');
          release = resolve;
        }),
    );

    const pending = open(page(load, (module) => module.Page, ['directory', 'media']));

    // Both are on their way before either has arrived.
    expect(asked).toEqual(['page', 'texts:directory,media']);
    expect(texts).toHaveBeenCalledTimes(1);

    const Page = () => null;

    release({ Page });

    await expect(pending).resolves.toEqual({ Component: Page });
  });

  it('opens a page without asking for anything when it names no texts', async () => {
    const texts = vi.spyOn(i18n, 'loadNamespaces');
    const Page = () => null;

    await expect(open(page(async () => ({ Page }), (module) => module.Page))).resolves.toEqual({ Component: Page });
    expect(texts).not.toHaveBeenCalled();
  });

  it('still opens the page when its texts could not be fetched: the page asks for them again', async () => {
    vi.spyOn(i18n, 'loadNamespaces').mockRejectedValue(new Error('offline'));
    const Page = () => null;

    await expect(loadTexts(['member'])).resolves.toBeUndefined();
    await expect(open(page(async () => ({ Page }), (module) => module.Page, ['member']))).resolves.toEqual({ Component: Page });
  });
});
