import { BaseService } from './base.service';
import { apiClient } from '../client';
import type {
  NoticeFilter,
  NoticeStageInput,
  NoticeStageKind,
  PaginatedResponse,
  ProcurementNotice,
  ProcurementNoticeInput,
} from '@/types';

export interface NoticeQuery {
  state?: NoticeFilter;
  search?: string;
}

class ProcurementNoticesService extends BaseService<ProcurementNotice> {
  constructor() {
    super('/procurement-notices');
  }

  async getPage(page = 1, pageSize = 10, { state = '', search = '' }: NoticeQuery = {}): Promise<PaginatedResponse<ProcurementNotice>> {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    if (state) params.append('state', state);
    if (search) params.append('search', search);
    try {
      return await apiClient.get<PaginatedResponse<ProcurementNotice>>(`${this.endpoint}?${params.toString()}`);
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  save(data: ProcurementNoticeInput, id?: number): Promise<ProcurementNotice> {
    return id
      ? apiClient.put<ProcurementNotice>(`${this.endpoint}${id}/`, data)
      : apiClient.post<ProcurementNotice>(this.endpoint, data);
  }

  saveStage(id: number, data: NoticeStageInput): Promise<ProcurementNotice> {
    return apiClient.post<ProcurementNotice>(`${this.endpoint}${id}/stages/`, data);
  }

  deleteStage(id: number, kind: NoticeStageKind): Promise<ProcurementNotice> {
    return apiClient.delete<ProcurementNotice>(`${this.endpoint}${id}/stages/${kind}/`);
  }

  cancel(id: number, reason: string): Promise<ProcurementNotice> {
    return apiClient.post<ProcurementNotice>(`${this.endpoint}${id}/cancel/`, { reason });
  }

  remove(id: number): Promise<void> {
    return apiClient.delete<void>(`${this.endpoint}${id}/`);
  }
}

export const procurementNoticesService = new ProcurementNoticesService();
