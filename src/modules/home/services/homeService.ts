import { http } from '@/shared/api';

import type {
  AdminHeroBanner,
  AdminHomeLayout,
  AdminHomeRow,
  AdminHomeSection,
  CreateFromTemplateRequest,
  HomeData,
  HomeLayout,
  HomeLayoutOrderEntry,
  HomeSectionInput,
  HomeSectionTemplate,
  HomeSectionView,
  Hub,
  SaveHeroBannerRequest,
  SaveHomeRowRequest,
} from '../types/home.types';

export const homeService = {
  get(signal?: AbortSignal): Promise<HomeData> {
    return http.get<HomeData>('/home', { signal });
  },
  /** The part of the home page that starts at `offset`. */
  sections(offset: number, signal?: AbortSignal): Promise<HomeLayout> {
    return http.get<HomeLayout>('/home/sections', { params: { offset }, signal });
  },
  /**
   * The personal sections of the signed-in member, filled; a section with nothing in it is left out. The country is
   * the one chosen on this device; without it the API uses the country of the account.
   */
  personalSections(country: string | null, signal?: AbortSignal): Promise<HomeSectionView[]> {
    return http.get<HomeSectionView[]>('/me/home/sections', { params: { country: country ?? undefined }, signal });
  },
  /** The sections that depend on a country alone, for a visitor who chose one. Nothing about the visitor is sent. */
  countrySections(country: string, signal?: AbortSignal): Promise<HomeSectionView[]> {
    return http.get<HomeSectionView[]>('/home/country-sections', { params: { country }, signal });
  },
  /** A themed page: its sections with their items. */
  hub(key: string, signal?: AbortSignal): Promise<Hub> {
    return http.get<Hub>(`/hubs/${key}`, { signal });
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
  /** The sections of one page; the home page when no page is named. */
  rows(page?: string, signal?: AbortSignal): Promise<AdminHomeRow[]> {
    return http.get<AdminHomeRow[]>('/admin/home/rows', { params: { page }, signal });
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
  layout(signal?: AbortSignal): Promise<AdminHomeLayout> {
    return http.get<AdminHomeLayout>('/admin/home/layout', { signal });
  },
  saveOrder(entries: HomeLayoutOrderEntry[]): Promise<AdminHomeLayout> {
    return http.put<AdminHomeLayout>('/admin/home/layout/order', { entries });
  },
  addRecommended(): Promise<AdminHomeRow[]> {
    return http.post<AdminHomeRow[]>('/admin/home/layout/recommended');
  },
  templates(signal?: AbortSignal): Promise<HomeSectionTemplate[]> {
    return http.get<HomeSectionTemplate[]>('/admin/home/section-templates', { signal });
  },
  createFromTemplate(request: CreateFromTemplateRequest): Promise<AdminHomeRow> {
    return http.post<AdminHomeRow>('/admin/home/rows/from-template', request);
  },
};
