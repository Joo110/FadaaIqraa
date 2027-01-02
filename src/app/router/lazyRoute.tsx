import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router-dom';

import { loadTexts } from '@/i18n/config';
import type { Namespace } from '@/i18n/config';

export type LazyRoute = NonNullable<RouteObject['lazy']>;

/**
 * A page that is fetched when its address is opened.
 *
 * `texts` names the groups of interface texts the page shows. They are asked for together with the page instead of
 * after it: without this a page was fetched, drawn up to its first text, and only then asked for the texts, one
 * round of requests later. That round is saved on every first visit of a page in a language whose texts are not
 * part of the application itself, and in Arabic on the pages whose texts never are (countries, scholars,
 * representatives, the member's library, the themed pages). A group that is not named here is still loaded, when
 * the page asks for it.
 */
export function page<TModule>(load: () => Promise<TModule>, pick: (module: TModule) => ComponentType, texts: readonly Namespace[] = []): LazyRoute {
  return async () => {
    const [module] = await Promise.all([load(), loadTexts(texts)]);

    return { Component: pick(module) };
  };
}
