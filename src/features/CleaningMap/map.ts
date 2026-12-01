import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DISTRICT_COLORS } from '@/config/districts';
import { MAP_STATUS_COLORS } from './rules';
import type { CleaningMapKind, CleaningMapStatus, DistrictShape, MapPoint } from '@/types';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const BISHKEK: L.LatLngBoundsExpression = [
  [42.79, 74.48],
  [42.94, 74.69],
];

export const createBaseMap = (container: HTMLElement, options: L.MapOptions = {}) => {
  const map = L.map(container, { zoomControl: true, minZoom: 11, maxZoom: 19, ...options });
  map.attributionControl.setPrefix(false);
  const tiles = L.tileLayer(TILES, {
    maxZoom: 19,
    referrerPolicy: 'strict-origin-when-cross-origin',
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
  }).addTo(map);
  return { map, tiles };
};

export const fitView = (map: L.Map, points: MapPoint[], animate = false) => {
  if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 17, animate });
  else if (points.length === 1) map.setView(points[0], 16, { animate });
  else map.fitBounds(BISHKEK, { animate });
};

export const drawDistricts = (layer: L.LayerGroup, districts: DistrictShape[]) => {
  districts.forEach((shape) => {
    L.polygon(shape.rings, {
      color: DISTRICT_COLORS[shape.id],
      weight: 1.5,
      opacity: 0.7,
      fillColor: DISTRICT_COLORS[shape.id],
      fillOpacity: 0.07,
      interactive: false,
    }).addTo(layer);
  });
};

export const lineStyle = (kind: CleaningMapKind, status: CleaningMapStatus, weight = 5): L.PolylineOptions => ({
  color: MAP_STATUS_COLORS[status],
  weight,
  opacity: 1,
  dashArray: kind === 'route' ? '10 8' : undefined,
  lineCap: 'round',
  lineJoin: 'round',
});

export const casingStyle = (weight = 5): L.PolylineOptions => ({
  color: '#ffffff',
  weight: weight + 4,
  opacity: 0.9,
  lineCap: 'round',
  lineJoin: 'round',
  interactive: false,
});
