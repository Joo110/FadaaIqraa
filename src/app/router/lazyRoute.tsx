import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router-dom';

export type LazyRoute = NonNullable<RouteObject['lazy']>;

export function page<TModule>(load: () => Promise<TModule>, pick: (module: TModule) => ComponentType): LazyRoute {
  return async () => ({ Component: pick(await load()) });
}
