import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Eraser, Maximize2, Redo2, Undo2 } from 'lucide-react';
import styles from '../CleaningMap.module.scss';
import { Button } from '@/components/common/Button';
import { casingStyle, createBaseMap, drawDistricts, fitView, lineStyle } from '../map';
import { MAP_STATUS_COLORS, MAP_STATUS_LABELS, MAP_STATUSES, formatLength, lineLength, roundPoint } from '../rules';
import type { CleaningMapItem, CleaningMapKind, CleaningMapStatus, DistrictShape, MapPoint, StreetMatch } from '@/types';

interface MapEditorProps {
  districts: DistrictShape[];
  others: CleaningMapItem[];
  points: MapPoint[];
  kind: CleaningMapKind;
  status: CleaningMapStatus;
  street?: StreetMatch | null;
  error?: string;
  readOnly?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onChange: (points: MapPoint[]) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onTakeChain?: (chain: MapPoint[]) => void;
}

const STREET_COLOR = '#0ea5e9';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export const MapEditor: React.FC<MapEditorProps> = ({
  districts,
  others,
  points,
  kind,
  status,
  street = null,
  error,
  readOnly = false,
  canUndo = false,
  canRedo = false,
  onChange,
  onUndo,
  onRedo,
  onTakeChain,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const contextRef = useRef<L.LayerGroup | null>(null);
  const streetRef = useRef<L.LayerGroup | null>(null);
  const lineRef = useRef<L.LayerGroup | null>(null);
  const handlesRef = useRef<L.LayerGroup | null>(null);
  const pointsRef = useRef(points);
  const handlersRef = useRef({ onChange, onUndo, onRedo, onTakeChain, readOnly });
  const [tilesFailed, setTilesFailed] = useState(false);

  pointsRef.current = points;
  handlersRef.current = { onChange, onUndo, onRedo, onTakeChain, readOnly };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { map, tiles } = createBaseMap(canvas, { doubleClickZoom: false });
    mapRef.current = map;
    let anyTile = false;
    tiles.once('tileload', () => {
      anyTile = true;
    });
    tiles.on('tileerror', () => {
      if (!anyTile) setTilesFailed(true);
    });

    contextRef.current = L.layerGroup().addTo(map);
    streetRef.current = L.layerGroup().addTo(map);
    lineRef.current = L.layerGroup().addTo(map);
    handlesRef.current = L.layerGroup().addTo(map);

    let fitted = false;
    const fitStart = () => {
      fitView(map, pointsRef.current);
      fitted = canvas.clientWidth > 0 && canvas.clientHeight > 0;
    };
    fitStart();

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (handlersRef.current.readOnly) return;
      handlersRef.current.onChange([...pointsRef.current, roundPoint([event.latlng.lat, event.latlng.lng])]);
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
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { readOnly: locked, onUndo: undo, onRedo: redo } = handlersRef.current;
      if (locked || !(event.ctrlKey || event.metaKey) || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if ((key === 'z' || key === 'я') && !event.shiftKey && undo) {
        event.preventDefault();
        undo();
      } else if (((key === 'z' || key === 'я') && event.shiftKey) || key === 'y' || key === 'н') {
        if (!redo) return;
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const layer = contextRef.current;
    if (!layer) return;
    layer.clearLayers();
    drawDistricts(layer, districts);
    others.forEach((item) => {
      L.polyline(item.points, { ...lineStyle(item.kind, item.status, 3), opacity: 0.45, interactive: false }).addTo(layer);
    });
  }, [districts, others]);

  useEffect(() => {
    const layer = streetRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!street) return;
    street.lines.forEach((chain) => {
      const highlight = L.polyline(chain, {
        color: STREET_COLOR,
        weight: 12,
        opacity: 0.45,
        lineCap: 'round',
        className: styles.streetChain,
      });
      highlight.bindTooltip(readOnly ? street.name : `${street.name}: нажмите, чтобы взять эту часть`, { sticky: true });
      highlight.on('click', (event: L.LeafletMouseEvent) => {
        L.DomEvent.stop(event);
        if (!handlersRef.current.readOnly) handlersRef.current.onTakeChain?.(chain);
      });
      highlight.addTo(layer);
    });
    map.fitBounds(L.latLngBounds(street.lines.flat()), { padding: [40, 40], maxZoom: 17 });
  }, [street, readOnly]);

  useEffect(() => {
    const line = lineRef.current;
    const handles = handlesRef.current;
    if (!line || !handles) return;
    line.clearLayers();
    handles.clearLayers();
    if (points.length === 0) return;

    const casing = L.polyline(points, casingStyle()).addTo(line);
    const path = L.polyline(points, { ...lineStyle(kind, status), interactive: false }).addTo(line);
    const color = MAP_STATUS_COLORS[status];

    const redraw = (next: MapPoint[]) => {
      casing.setLatLngs(next);
      path.setLatLngs(next);
    };

    points.forEach((point, index) => {
      const edge = index === 0 ? styles.vertexStart : index === points.length - 1 ? styles.vertexEnd : '';
      const marker = L.marker(point, {
        draggable: !readOnly,
        interactive: !readOnly,
        keyboard: false,
        title: readOnly ? '' : `Точка ${index + 1}: перетащите, чтобы сдвинуть; правая кнопка или долгое нажатие — убрать`,
        icon: L.divIcon({
          className: `${styles.vertex} ${edge}`,
          html: `<span style="border-color:${color}"></span>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
      });
      marker.on('drag', () => {
        const moved = marker.getLatLng();
        redraw(pointsRef.current.map((p, i) => (i === index ? [moved.lat, moved.lng] : p)));
      });
      marker.on('dragend', () => {
        const moved = marker.getLatLng();
        handlersRef.current.onChange(
          pointsRef.current.map((p, i) => (i === index ? roundPoint([moved.lat, moved.lng]) : p)),
        );
      });
      marker.on('contextmenu', (event: L.LeafletMouseEvent) => {
        L.DomEvent.preventDefault(event.originalEvent);
        handlersRef.current.onChange(pointsRef.current.filter((_, i) => i !== index));
      });
      marker.addTo(handles);
    });

    if (readOnly) return;
    points.slice(1).forEach((point, index) => {
      const [lat1, lon1] = points[index];
      const middle: MapPoint = [(lat1 + point[0]) / 2, (lon1 + point[1]) / 2];
      const insertAt = (at: MapPoint) => {
        const next = [...pointsRef.current];
        next.splice(index + 1, 0, roundPoint(at));
        handlersRef.current.onChange(next);
      };
      const plus = L.marker(middle, {
        draggable: true,
        keyboard: false,
        title: 'Добавить точку здесь: нажмите или потяните',
        icon: L.divIcon({ className: styles.midpoint, html: '<span>+</span>', iconSize: [18, 18], iconAnchor: [9, 9] }),
      });
      plus.on('click', () => insertAt(middle));
      plus.on('dragend', () => {
        const moved = plus.getLatLng();
        insertAt([moved.lat, moved.lng]);
      });
      plus.addTo(handles);
    });
  }, [points, kind, status, readOnly]);

  const showLine = () => {
    if (mapRef.current) fitView(mapRef.current, points, true);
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
              <Button type="button" size="sm" variant="outline" icon={<Undo2 size={15} />} onClick={onUndo} disabled={!canUndo} title="Ctrl+Z">
                Отменить
              </Button>
              <Button type="button" size="sm" variant="outline" icon={<Redo2 size={15} />} onClick={onRedo} disabled={!canRedo} title="Ctrl+Y">
                Вернуть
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
        className={`${styles.editorMap} ${readOnly ? styles.editorMapReadOnly : ''} ${error ? styles.editorMapError : ''}`}
        role="application"
        aria-label="Карта для рисования линии"
      />
      {tilesFailed && <p className={styles.editorWarning}>Подложка карты не загрузилась — проверьте интернет.</p>}
      {error && (
        <p className={styles.editorError} role="alert">
          {error}
        </p>
      )}
      <ul className={styles.statusLegend} aria-label="Цвет линии — статус работ">
        {MAP_STATUSES.map((value) => (
          <li key={value} className={value === status ? styles.statusLegendOn : ''}>
            <span className={`${styles.legendLine} ${kind === 'route' ? styles.legendDashed : ''}`} style={{ color: MAP_STATUS_COLORS[value] }} />
            {MAP_STATUS_LABELS[value]}
          </li>
        ))}
      </ul>
    </div>
  );
};
