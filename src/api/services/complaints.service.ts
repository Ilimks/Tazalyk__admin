import { BaseService } from './base.service';
import { apiClient } from '../client';
import type { Complaint, ComplaintFilters, ComplaintReplyInput, ComplaintUpdate, PaginatedResponse } from '@/types';

class ComplaintsService extends BaseService<Complaint> {
  constructor() {
    super('/complaints');
  }

  async getPage(page: number = 1, pageSize: number = 10, filters: ComplaintFilters = {}): Promise<PaginatedResponse<Complaint>> {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    if (filters.status) params.append('status', filters.status);
    if (filters.appeal_type) params.append('appeal_type', filters.appeal_type);
    if (filters.complaint_type) params.append('complaint_type', filters.complaint_type);
    if (filters.district) params.append('district', filters.district);
    if (filters.search) params.append('search', filters.search);

    try {
      return await apiClient.get<PaginatedResponse<Complaint>>(`${this.endpoint}?${params.toString()}`);
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  patch(id: string, data: ComplaintUpdate): Promise<Complaint> {
    return apiClient.patch<Complaint>(`${this.endpoint}${id}/`, data);
  }

  reply(id: string, data: ComplaintReplyInput): Promise<Complaint> {
    return apiClient.post<Complaint>(`${this.endpoint}${id}/reply/`, data);
  }

  downloadPhoto(complaintId: string, photoId: number): Promise<Blob> {
    return apiClient.download(`${this.endpoint}${complaintId}/photos/${photoId}/`);
  }
}

export const complaintsService = new ComplaintsService();
