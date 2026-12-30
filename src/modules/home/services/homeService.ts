import { http } from '@/shared/api';

import type { AdminHeroBanner, AdminHomeRow, AdminHomeSection, HomeData, HomeSectionInput, SaveHeroBannerRequest, SaveHomeRowRequest } from '../types/home.types';

export const homeService = {
  get(signal?: AbortSignal): Promise<HomeData> {
    return http.get<HomeData>('/home', { signal });
  },
};

export const adminHomeService = {
  banners(signal?: AbortSignal): Promise<AdminHeroBanner[]> {
    return http.get<AdminHeroBanner[]>('/admin/home/banners', { signal });
  },
  createBanner(request: SaveHeroBannerRequest): Promise<AdminHeroBanner> {
    return http.post<AdminHeroBanner>('/admin/home/banners', request);
  },
  updateBanner(id: string, request: SaveHeroBannerRequest): Promise<AdminHeroBanner> {
    return http.put<AdminHeroBanner>(`/admin/home/banners/${id}`, request);
  },
  removeBanner(id: string): Promise<void> {
    return http.delete(`/admin/home/banners/${id}`);
  },
  reorderBanners(ids: string[]): Promise<void> {
    return http.put('/admin/home/banners/order', { ids });
  },
  sections(signal?: AbortSignal): Promise<AdminHomeSection[]> {
    return http.get<AdminHomeSection[]>('/admin/home/sections', { signal });
  },
  saveSections(items: HomeSectionInput[]): Promise<AdminHomeSection[]> {
    return http.put<AdminHomeSection[]>('/admin/home/sections', { items });
  },
  rows(signal?: AbortSignal): Promise<AdminHomeRow[]> {
    return http.get<AdminHomeRow[]>('/admin/home/rows', { signal });
  },
  createRow(request: SaveHomeRowRequest): Promise<AdminHomeRow> {
    return http.post<AdminHomeRow>('/admin/home/rows', request);
  },
  updateRow(id: string, request: SaveHomeRowRequest): Promise<AdminHomeRow> {
    return http.put<AdminHomeRow>(`/admin/home/rows/${id}`, request);
  },
  removeRow(id: string): Promise<void> {
    return http.delete(`/admin/home/rows/${id}`);
  },
  reorderRows(ids: string[]): Promise<void> {
    return http.put('/admin/home/rows/order', { ids });
  },
};
