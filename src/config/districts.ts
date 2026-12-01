import type { DistrictId } from '@/types';

export const DISTRICTS: DistrictId[] = ['leninsky', 'oktyabrsky', 'pervomaisky', 'sverdlovsky'];

export const DISTRICT_LABELS: Record<DistrictId, string> = {
  leninsky: 'Ленинский район',
  oktyabrsky: 'Октябрьский район',
  pervomaisky: 'Первомайский район',
  sverdlovsky: 'Свердловский район',
};

export const DISTRICT_COLORS: Record<DistrictId, string> = {
  leninsky: '#2563eb',
  oktyabrsky: '#dc2626',
  pervomaisky: '#d97706',
  sverdlovsky: '#16a34a',
};

export const DISTRICT_OPTIONS = DISTRICTS.map((value) => ({ value, label: DISTRICT_LABELS[value] }));
