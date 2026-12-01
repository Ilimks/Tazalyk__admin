import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { complaintsService } from '@/api/services/complaints.service';
import { isMissingPage, toLoadError, toSaveError } from '@/utils/apiErrors';
import type {
  AppealType,
  Complaint,
  ComplaintReplyInput,
  ComplaintStatus,
  ComplaintType,
  ComplaintUpdate,
  DistrictId,
  SaveResult,
} from '@/types';

interface ComplaintsState {
  complaints: Complaint[];
  loading: boolean;
  loadError: string | null;
  newCountError: boolean;
  totalCount: number;
  currentPage: number;
  pageSize: number;
  status: ComplaintStatus | '';
  appealType: AppealType | '';
  complaintType: ComplaintType | '';
  district: DistrictId | '';
  search: string;
  newCount: number | null;
  fetchPage: (page?: number, pageSize?: number) => Promise<void>;
  setStatus: (status: ComplaintStatus | '') => void;
  setAppealType: (appealType: AppealType | '') => void;
  setComplaintType: (complaintType: ComplaintType | '') => void;
  setDistrict: (district: DistrictId | '') => void;
  setSearch: (search: string) => void;
  resetFilters: () => void;
  fetchNewCount: () => Promise<void>;
  updateComplaint: (id: string, data: ComplaintUpdate) => Promise<SaveResult<Complaint>>;
  replyComplaint: (id: string, data: ComplaintReplyInput) => Promise<SaveResult<Complaint>>;
  deleteComplaint: (id: string) => Promise<boolean>;
  goToPage: (page: number) => void;
}

let lastRequest = 0;

export const useComplaintsStore = create<ComplaintsState>()(
  devtools((set, get) => {
    const applyUpdated = async (updated: Complaint) => {
      const { status, appealType, district, currentPage, pageSize } = get();
      const leftFilter =
        (status && updated.status !== status) ||
        (appealType && updated.appeal_type !== appealType) ||
        (district && updated.district !== district);
      if (leftFilter) {
        await get().fetchPage(currentPage, pageSize);
      } else {
        set((state) => ({
          complaints: state.complaints.map((item) => (item.id === updated.id ? updated : item)),
        }));
      }
      get().fetchNewCount();
      return updated;
    };

    return {
      complaints: [],
      loading: false,
      loadError: null,
      newCountError: false,
      totalCount: 0,
      currentPage: 1,
      pageSize: 10,
      status: '',
      appealType: '',
      complaintType: '',
      district: '',
      search: '',
      newCount: null,

      fetchPage: async (page = 1, pageSize = 10) => {
        const requestId = ++lastRequest;
        const { status, appealType, complaintType, district, search } = get();
        set({ loading: true, loadError: null });
        let response: Awaited<ReturnType<typeof complaintsService.getPage>>;
        try {
          response = await complaintsService.getPage(page, pageSize, {
            status,
            appeal_type: appealType,
            complaint_type: complaintType,
            district,
            search,
          });
        } catch (error) {
          if (requestId !== lastRequest) return;
          if (isMissingPage(error) && page > 1) {
            get().fetchPage(page - 1, pageSize);
            return;
          }
          console.error('Failed to fetch complaints page:', error);
          set({ loadError: toLoadError(error), loading: false, complaints: [] });
          return;
        }
        if (requestId !== lastRequest) return;
        set({
          complaints: response.results,
          totalCount: response.count,
          currentPage: page,
          pageSize,
          loading: false,
          ...(status === 'new' && !appealType && !complaintType && !district && !search ? { newCount: response.count } : {}),
        });
      },

      setStatus: (status) => {
        set({ status });
        get().fetchPage(1, get().pageSize);
      },

      setAppealType: (appealType) => {
        set({ appealType });
        get().fetchPage(1, get().pageSize);
      },

      setComplaintType: (complaintType) => {
        set({ complaintType });
        get().fetchPage(1, get().pageSize);
      },

      setDistrict: (district) => {
        set({ district });
        get().fetchPage(1, get().pageSize);
      },

      setSearch: (search) => {
        set({ search });
        get().fetchPage(1, get().pageSize);
      },

      resetFilters: () => {
        set({ status: '', appealType: '', complaintType: '', district: '', search: '' });
        get().fetchPage(1, get().pageSize);
      },

      fetchNewCount: async () => {
        try {
          const response = await complaintsService.getPage(1, 1, { status: 'new' });
          set({ newCount: response.count, newCountError: false });
        } catch {
          set({ newCountError: true });
        }
      },

      updateComplaint: async (id, data) => {
        try {
          return { success: true, data: await applyUpdated(await complaintsService.patch(id, data)) };
        } catch (error) {
          console.error('Failed to update complaint:', error);
          return toSaveError(error);
        }
      },

      replyComplaint: async (id, data) => {
        try {
          return { success: true, data: await applyUpdated(await complaintsService.reply(id, data)) };
        } catch (error) {
          console.error('Failed to reply to complaint:', error);
          return toSaveError(error);
        }
      },

      deleteComplaint: async (id) => {
        const success = await complaintsService.delete(id);
        if (success) {
          const { currentPage, pageSize, complaints } = get();
          const page = complaints.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
          await get().fetchPage(page, pageSize);
          get().fetchNewCount();
        }
        return success;
      },

      goToPage: (page) => {
        get().fetchPage(page, get().pageSize);
      },
    };
  })
);
