import type { ComponentProps } from 'react';
import type { StatusBadge } from '@/components/common/StatusBadge';
import type { AppealType, ComplaintStatus, ComplaintType } from '@/types';

type BadgeStatus = ComponentProps<typeof StatusBadge>['status'];

export const COMPLAINT_STATUSES: ComplaintStatus[] = ['new', 'in_progress', 'resolved', 'rejected'];

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  new: 'Новое',
  in_progress: 'В работе',
  resolved: 'Решено',
  rejected: 'Отклонено',
};

export const COMPLAINT_FILTER_LABELS: Record<ComplaintStatus, string> = {
  new: 'Новые',
  in_progress: 'В работе',
  resolved: 'Решённые',
  rejected: 'Отклонённые',
};

export const COMPLAINT_STATUS_BADGES: Record<ComplaintStatus, BadgeStatus> = {
  new: 'info',
  in_progress: 'warning',
  resolved: 'success',
  rejected: 'error',
};

export const COMPLAINT_STATUS_OPTIONS = COMPLAINT_STATUSES.map((value) => ({
  value,
  label: COMPLAINT_STATUS_LABELS[value],
}));

export const APPEAL_TYPES: AppealType[] = ['complaint', 'suggestion', 'gratitude', 'question', 'other'];

export const APPEAL_TYPE_LABELS: Record<AppealType, string> = {
  complaint: 'Жалоба',
  suggestion: 'Предложение',
  gratitude: 'Благодарность',
  question: 'Вопрос',
  other: 'Другое',
};

export const APPEAL_TYPE_OPTIONS = APPEAL_TYPES.map((value) => ({ value, label: APPEAL_TYPE_LABELS[value] }));

export const COMPLAINT_TYPES: ComplaintType[] = [
  'waste_issue',
  'billing_error',
  'service_quality',
  'employee_complaint',
  'other',
];

export const COMPLAINT_TYPE_LABELS: Record<ComplaintType, string> = {
  waste_issue: 'Проблема с вывозом отходов',
  billing_error: 'Неправильное начисление за вывоз мусора',
  service_quality: 'Качество услуг',
  employee_complaint: 'Работа сотрудника',
  other: 'Другое',
};

export const appealTitle = (complaint: { number?: number; subject?: string }) =>
  [complaint.number ? `№ ${complaint.number}` : '', complaint.subject || ''].filter(Boolean).join(' · ');
