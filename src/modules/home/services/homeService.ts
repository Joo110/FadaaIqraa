import { http } from '@/shared/api';

import type { HomeData } from '../types/home.types';

export const homeService = {
  get(signal?: AbortSignal): Promise<HomeData> {
    return http.get<HomeData>('/home', { signal });
  },
};
