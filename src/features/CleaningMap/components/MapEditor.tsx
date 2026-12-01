import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Eraser, Maximize2, Undo2 } from 'lucide-react';
import styles from '../CleaningMap.module.scss';
import { Button } from '@/components/common/Button';
import { DISTRICT_COLORS } from '@/config/districts';
import { formatLength, lineLength, roundPoint } from '../rules';
import type { CleaningMapItem, CleaningMapKind, DistrictId, DistrictShape, MapPoint } from '@/types';

interface MapEditorProps {
  districts: DistrictShape[];
  others: CleaningMapItem[];
  points: MapPoint[];
  kind: CleaningMapKind;
  district: DistrictId | '';
  error?: string;
  readOnly?: boolean;
  onChange: (points: MapPoint[]) => void;
}

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const BISHKEK: L.LatLngBoundsExpression = [
  [42.79, 74.48],
  [42.94, 74.69],
];
const DRAFT_COLOR = '#102382';

const fitView = (map: L.Map, points: MapPoint[]) => {
  if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 17, animate: false });
  else if (points.length === 1) map.setView(points[0], 16, { animate: false });
  else map.fitBounds(BISHKEK, { animate: false });
};

const lineStyle = (kind: CleaningMapKind, color: string): L.PolylineOptions => ({
  color,
  weight: 5,
  opacity: 0.95,
  dashArray: kind === 'route' ? '10 8' : undefined,
  lineCap: 'round',
  lineJoin: 'round',
  interactive: false,
});

export const MapEditor: React.FC<MapEditorProps> = ({
  districts,
  others,
  points,
  kind,
  district,
  error,
  readOnly = false,
  onChange,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);
  const vertexLayerRef = useRef<L.LayerGroup | null>(null);
  const contextRef = useRef<L.LayerGroup | null>(null);
  const pointsRef = useRef(points);
  const onChangeRef = useRef(onChange);
  const readOnlyRef = useRef(readOnly);
  const [tilesFailed, setTilesFailed] = useState(false);

  pointsRef.current = points;
  onChangeRef.current = onChange;
  readOnlyRef.current = readOnly;

  const color = district ? DISTRICT_COLORS[district] : DRAFT_COLOR;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const map = L.map(canvas, { zoomControl: true, minZoom: 11, maxZoom: 19, doubleClickZoom: false });
    mapRef.current = map;
    map.attributionControl.setPrefix(false);
    let anyTile = false;
    const tiles = L.tileLayer(TILES, {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(map);
    tiles.once('tileload', () => {
      anyTile = true;
    });
    tiles.on('tileerror', () => {
      if (!anyTile) setTilesFailed(true);
    });

    contextRef.current = L.layerGroup().addTo(map);
    lineRef.current = L.polyline([], lineStyle(kind, color)).addTo(map);
    vertexLayerRef.current = L.layerGroup().addTo(map);

    let fitted = false;
    const fitStart = () => {
      fitView(map, pointsRef.current);
      fitted = canvas.clientWidth > 0 && canvas.clientHeight > 0;
    };
    fitStart();

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (readOnlyRef.current) return;
      onChangeRef.current([...pointsRef.current, roundPoint([event.latlng.lat, event.latlng.lng])]);
    });

    const resize = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      if (!fitted) fitStart();
    });
    resize.observe(canvas);

    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const layer = contextRef.current;
    if (!layer) return;
    layer.clearLayers();
    districts.forEach((shape) => {
      L.polygon(shape.rings, {
        color: DISTRICT_COLORS[shape.id],
        weight: 1.5,
        opacity: 0.6,
        fillColor: DISTRICT_COLORS[shape.id],
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(layer);
    });
    others.forEach((item) => {
      L.polyline(item.points, {
        ...lineStyle(item.kind, DISTRICT_COLORS[item.district]),
        weight: 3,
        opacity: 0.35,
      }).addTo(layer);
    });
  }, [districts, others]);

  useEffect(() => {
    const line = lineRef.current;
    const vertices = vertexLayerRef.current;
    if (!line || !vertices) return;
    line.setStyle(lineStyle(kind, color));
    line.setLatLngs(points);
    vertices.clearLayers();
    points.forEach((point, index) => {
      const edge = index === 0 ? styles.vertexStart : index === points.length - 1 ? styles.vertexEnd : '';
      const marker = L.marker(point, {
        draggable: !readOnly,
        interactive: !readOnly,
        keyboard: false,
        title: readOnly ? '' : `Точка ${index + 1}. Перетащите, чтобы сдвинуть; правая кнопка — убрать`,
        icon: L.divIcon({
          className: `${styles.vertex} ${edge}`,
          html: `<span style="border-color:${color}"></span>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
      });
      marker.on('drag', () => {
        const moved = marker.getLatLng();
        line.setLatLngs(pointsRef.current.map((p, i) => (i === index ? [moved.lat, moved.lng] : p)));
      });
      marker.on('dragend', () => {
        const moved = marker.getLatLng();
        onChangeRef.current(
          pointsRef.current.map((p, i) => (i === index ? roundPoint([moved.lat, moved.lng]) : p)),
        );
      });
      marker.on('contextmenu', (event: L.LeafletMouseEvent) => {
        L.DomEvent.preventDefault(event.originalEvent);
        onChangeRef.current(pointsRef.current.filter((_, i) => i !== index));
      });
      marker.addTo(vertices);
    });
  }, [points, kind, color, readOnly]);

  const showLine = () => {
    if (mapRef.current) fitView(mapRef.current, points);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.editorBar}>
        <span className={styles.editorFacts} aria-live="polite">
          {points.length === 0
            ? 'Линия не нарисована'
            : `Точек: ${points.length} · длина ${formatLength(lineLength(points))}`}
        </span>
        <div className={styles.editorActions}>
          {!readOnly && (
            <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            icon={<Undo2 size={15} />}
            onClick={() => onChange(points.slice(0, -1))}
            disabled={points.length === 0}
          >
            Убрать последнюю точку
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            icon={<Eraser size={15} />}
            onClick={() => onChange([])}
            disabled={points.length === 0}
          >
            Стереть линию
          </Button>
            </>
          )}
          <Button type="button" size="sm" variant="outline" icon={<Maximize2 size={15} />} onClick={showLine}>
            {points.length ? 'Показать линию' : 'Весь город'}
          </Button>
        </div>
      </div>
      <div
        ref={canvasRef}
        className={`${styles.editorMap} ${error ? styles.editorMapError : ''}`}
        role="application"
        aria-label="Карта для рисования линии"
      />
      {tilesFailed && <p className={styles.editorWarning}>Подложка карты не загрузилась — проверьте интернет.</p>}
      {!readOnly && (
      <p className={error ? styles.editorError : styles.editorHint} role={error ? 'alert' : undefined}>
        {error ||
          'Нажимайте на карту по ходу улицы или маршрута — каждая точка продолжает линию. Точку можно перетащить, правой кнопкой мыши — убрать.'}
      </p>
      )}
    </div>
  );
};
