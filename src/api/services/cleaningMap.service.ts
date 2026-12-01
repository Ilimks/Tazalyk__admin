import { apiClient } from '../client';
import type { CleaningMapData, CleaningMapItem, CleaningMapItemInput, CleaningMapStatus, StreetMatch } from '@/types';

const ITEMS = '/cleaning-map/items/';

export const cleaningMapService = {
  getMap: () => apiClient.get<CleaningMapData>('/cleaning-map/'),

  list: () => apiClient.get<CleaningMapItem[]>(ITEMS),

  async getPage() {
    const items = await apiClient.get<CleaningMapItem[]>(ITEMS);
    return { count: items.length, results: items };
  },

  create: (data: CleaningMapItemInput) => apiClient.post<CleaningMapItem>(ITEMS, data),

  update: (id: number, data: CleaningMapItemInput) => apiClient.put<CleaningMapItem>(`${ITEMS}${id}/`, data),

  setStatus: (id: number, status: CleaningMapStatus) => apiClient.patch<CleaningMapItem>(`${ITEMS}${id}/`, { status }),

  remove: (id: number) => apiClient.delete<void>(`${ITEMS}${id}/`),

  searchStreets: (query: string) =>
    apiClient.get<{ results: StreetMatch[] }>(`/cleaning-map/streets/?q=${encodeURIComponent(query)}`),
};
