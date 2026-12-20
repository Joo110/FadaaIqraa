import type { RouteObject } from 'react-router-dom';

import { adminRoutes } from './adminRoutes';
import { publicRoutes } from './publicRoutes';

export const routes: RouteObject[] = [...adminRoutes, ...publicRoutes];
