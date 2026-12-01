import type { ComponentProps } from 'react';
import type { StatusBadge } from '@/components/common/StatusBadge';
import type { CleaningMapKind, CleaningMapStatus, DistrictId, DistrictShape, MapPoint } from '@/types';

type BadgeStatus = ComponentProps<typeof StatusBadge>['status'];

export const MAP_STATUSES: CleaningMapStatus[] = ['planned', 'in_progress', 'done', 'problem', 'paused'];

export const MAP_STATUS_LABELS: Record<CleaningMapStatus, string> = {
  planned: 'Запланировано',
  in_progress: 'В работе',
  done: 'Завершено',
  problem: 'Проблемный участок',
  paused: 'Приостановлено',
};

export const MAP_STATUS_BADGES: Record<CleaningMapStatus, BadgeStatus> = {
  planned: 'info',
  in_progress: 'warning',
  done: 'success',
  problem: 'error',
  paused: 'pending',
};

export const MAP_STATUS_OPTIONS = MAP_STATUSES.map((value) => ({ value, label: MAP_STATUS_LABELS[value] }));

export const MAP_STATUS_COLORS: Record<CleaningMapStatus, string> = {
  planned: '#2563eb',
  in_progress: '#f59e0b',
  done: '#16a34a',
  problem: '#dc2626',
  paused: '#64748b',
};

export const MAP_KINDS: CleaningMapKind[] = ['street', 'route'];

export const MAP_KIND_LABELS: Record<CleaningMapKind, string> = {
  street: 'Улица',
  route: 'Маршрут уборки',
};

export const MAP_KIND_OPTIONS = MAP_KINDS.map((value) => ({ value, label: MAP_KIND_LABELS[value] }));

export const MAX_POINTS = 1000;

const insideRing = ([lat, lon]: MapPoint, ring: MapPoint[]) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [latI, lonI] = ring[i];
    const [latJ, lonJ] = ring[j];
    if (latI > lat !== latJ > lat && lon < ((lonJ - lonI) * (lat - latI)) / (latJ - latI) + lonI) {
      inside = !inside;
    }
  }
  return inside;
};

export const districtAt = (point: MapPoint, districts: DistrictShape[]): DistrictId | null =>
  districts.find((district) => district.rings.some((ring) => insideRing(point, ring)))?.id ?? null;

const EARTH_RADIUS = 6371000;

const distance = ([lat1, lon1]: MapPoint, [lat2, lon2]: MapPoint) => {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(a));
};

export const lineLength = (points: MapPoint[]) =>
  points.slice(1).reduce((total, point, index) => total + distance(points[index], point), 0);

export const formatLength = (meters: number) =>
  meters < 1000
    ? `${Math.round(meters)} м`
    : `${(meters / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} км`;

export const roundPoint = ([lat, lon]: MapPoint): MapPoint => [
  Math.round(lat * 1e6) / 1e6,
  Math.round(lon * 1e6) / 1e6,
];
