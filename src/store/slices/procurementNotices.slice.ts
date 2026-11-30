import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { procurementNoticesService } from '@/api/services/procurementNotices.service';
import { isMissingPage, toLoadError, toSaveError } from '@/utils/apiErrors';
import type {
  NoticeFilter,
  NoticeStageInput,
  NoticeStageKind,
  ProcurementNotice,
  ProcurementNoticeInput,
  SaveResult,
} from '@/types';

interface ProcurementNoticesState {
  notices: ProcurementNotice[];
  loading: boolean;
  loadError: string | null;
  totalCount: number;
  currentPage: number;
  pageSize: number;
  filter: NoticeFilter;
  search: string;
  attentionCount: number | null;
  attentionError: boolean;
  fetchPage: (page?: number, pageSize?: number) => Promise<void>;
  setFilter: (filter: NoticeFilter) => void;
  setSearch: (search: string) => void;
  goToPage: (page: number) => void;
  fetchAttentionCount: () => Promise<void>;
  saveNotice: (data: ProcurementNoticeInput, id?: number) => Promise<SaveResult<ProcurementNotice>>;
  saveStage: (id: number, data: NoticeStageInput) => Promise<SaveResult<ProcurementNotice>>;
  deleteStage: (id: number, kind: NoticeStageKind) => Promise<SaveResult<ProcurementNotice>>;
  cancelNotice: (id: number, reason: string) => Promise<SaveResult<ProcurementNotice>>;
  deleteNotice: (id: number) => Promise<SaveResult>;
}

let lastRequest = 0;

export const useProcurementNoticesStore = create<ProcurementNoticesState>()(
  devtools((set, get) => {
    const replace = (notice: ProcurementNotice) => {
      set((state) => ({ notices: state.notices.map((item) => (item.id === notice.id ? notice : item)) }));
      get().fetchAttentionCount();
    };

    const mutate = async (
      action: () => Promise<ProcurementNotice>,
      label: string,
    ): Promise<SaveResult<ProcurementNotice>> => {
      try {
        const notice = await action();
        replace(notice);
        return { success: true, data: notice };
      } catch (error) {
        console.error(`Failed to ${label}:`, error);
        return toSaveError(error);
      }
    };

    return {
      notices: [],
      loading: false,
      loadError: null,
      totalCount: 0,
      currentPage: 1,
      pageSize: 10,
      filter: '',
      search: '',
      attentionCount: null,
      attentionError: false,

      fetchPage: async (page = 1, pageSize = get().pageSize) => {
        const requestId = ++lastRequest;
        const { filter, search } = get();
        set({ loading: true, loadError: null });
        try {
          const response = await procurementNoticesService.getPage(page, pageSize, { state: filter, search });
          if (requestId !== lastRequest) return;
          set({
            notices: response.results,
            totalCount: response.count,
            currentPage: page,
            pageSize,
            loading: false,
            ...(filter === 'attention' && !search ? { attentionCount: response.count, attentionError: false } : {}),
          });
        } catch (error) {
          if (requestId !== lastRequest) return;
          if (isMissingPage(error) && page > 1) {
            get().fetchPage(page - 1, pageSize);
            return;
          }
          console.error('Failed to fetch procurement notices:', error);
          set({ loadError: toLoadError(error), loading: false, notices: [] });
        }
      },

      setFilter: (filter) => {
        set({ filter });
        get().fetchPage(1);
      },

      setSearch: (search) => {
        set({ search });
        get().fetchPage(1);
      },

      goToPage: (page) => {
        get().fetchPage(page);
      },

      fetchAttentionCount: async () => {
        try {
          const response = await procurementNoticesService.getPage(1, 1, { state: 'attention' });
          set({ attentionCount: response.count, attentionError: false });
        } catch {
          set({ attentionError: true });
        }
      },

      saveNotice: async (data, id) => {
        try {
          const notice = await procurementNoticesService.save(data, id);
          if (id) replace(notice);
          else await get().fetchPage(1);
          return { success: true, data: notice };
        } catch (error) {
          console.error('Failed to save procurement notice:', error);
          return toSaveError(error);
        }
      },

      saveStage: (id, data) => mutate(() => procurementNoticesService.saveStage(id, data), 'save stage'),

      deleteStage: (id, kind) => mutate(() => procurementNoticesService.deleteStage(id, kind), 'delete stage'),

      cancelNotice: (id, reason) => mutate(() => procurementNoticesService.cancel(id, reason), 'cancel notice'),

      deleteNotice: async (id) => {
        try {
          await procurementNoticesService.remove(id);
        } catch (error) {
          console.error('Failed to delete procurement notice:', error);
          return toSaveError(error);
        }
        const { currentPage, notices } = get();
        await get().fetchPage(notices.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage);
        get().fetchAttentionCount();
        return { success: true };
      },
    };
  }),
);
