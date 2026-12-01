import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { cleaningMapService } from '@/api/services/cleaningMap.service';
import { toLoadError, toSaveError } from '@/utils/apiErrors';
import type {
  CleaningMapItem,
  CleaningMapItemInput,
  CleaningMapKind,
  CleaningMapStatus,
  DistrictId,
  DistrictShape,
  SaveResult,
} from '@/types';

interface CleaningMapState {
  items: CleaningMapItem[];
  districts: DistrictShape[];
  loading: boolean;
  loaded: boolean;
  loadError: string | null;
  district: DistrictId | '';
  status: CleaningMapStatus | '';
  kind: CleaningMapKind | '';
  search: string;
  load: () => Promise<void>;
  setDistrict: (district: DistrictId | '') => void;
  setStatus: (status: CleaningMapStatus | '') => void;
  setKind: (kind: CleaningMapKind | '') => void;
  setSearch: (search: string) => void;
  resetFilters: () => void;
  saveItem: (data: CleaningMapItemInput, id?: number) => Promise<SaveResult<CleaningMapItem>>;
  changeStatus: (id: number, status: CleaningMapStatus) => Promise<SaveResult<CleaningMapItem>>;
  deleteItem: (id: number) => Promise<SaveResult>;
}

const sortItems = (items: CleaningMapItem[]) =>
  [...items].sort(
    (a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name, 'ru') || a.id - b.id,
  );

let lastRequest = 0;

export const useCleaningMapStore = create<CleaningMapState>()(
  devtools((set, get) => {
    const put = (item: CleaningMapItem) => {
      const others = get().items.filter((existing) => existing.id !== item.id);
      set({ items: sortItems([...others, item]) });
      return item;
    };

    return {
      items: [],
      districts: [],
      loading: false,
      loaded: false,
      loadError: null,
      district: '',
      status: '',
      kind: '',
      search: '',

      load: async () => {
        const requestId = ++lastRequest;
        set({ loading: true, loadError: null });
        try {
          const [items, map] = await Promise.all([cleaningMapService.list(), cleaningMapService.getMap()]);
          if (requestId !== lastRequest) return;
          set({ items: sortItems(items), districts: map.districts, loading: false, loaded: true });
        } catch (error) {
          if (requestId !== lastRequest) return;
          console.error('Failed to load cleaning map:', error);
          set({ loading: false, loadError: toLoadError(error) });
        }
      },

      setDistrict: (district) => set({ district }),
      setStatus: (status) => set({ status }),
      setKind: (kind) => set({ kind }),
      setSearch: (search) => set({ search }),
      resetFilters: () => set({ district: '', status: '', kind: '', search: '' }),

      saveItem: async (data, id) => {
        try {
          const saved = id ? await cleaningMapService.update(id, data) : await cleaningMapService.create(data);
          return { success: true, data: put(saved) };
        } catch (error) {
          console.error('Failed to save cleaning map item:', error);
          return toSaveError(error);
        }
      },

      changeStatus: async (id, status) => {
        try {
          return { success: true, data: put(await cleaningMapService.setStatus(id, status)) };
        } catch (error) {
          console.error('Failed to change cleaning map status:', error);
          return toSaveError(error);
        }
      },

      deleteItem: async (id) => {
        try {
          await cleaningMapService.remove(id);
          set({ items: get().items.filter((item) => item.id !== id) });
          return { success: true };
        } catch (error) {
          console.error('Failed to delete cleaning map item:', error);
          return toSaveError(error);
        }
      },
    };
  }),
);
