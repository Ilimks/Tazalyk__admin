import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import L from 'leaflet';
import styles from '../CleaningMap.module.scss';
import { casingStyle, createBaseMap, drawDistricts, fitView, lineStyle } from '../map';
import type { CleaningMapItem, DistrictShape } from '@/types';

interface CleaningMapOverviewProps {
  districts: DistrictShape[];
  items: CleaningMapItem[];
  onOpen: (item: CleaningMapItem) => void;
}

export interface CleaningMapOverviewHandle {
  focus: (item: CleaningMapItem) => void;
}

const FLASH_MS = 1600;

export const CleaningMapOverview = forwardRef<CleaningMapOverviewHandle, CleaningMapOverviewProps>(
  ({ districts, items, onOpen }, ref) => {
    const canvasRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const districtLayerRef = useRef<L.LayerGroup | null>(null);
    const lineLayerRef = useRef<L.LayerGroup | null>(null);
    const shapesRef = useRef(new Map<number, L.Polyline>());
    const onOpenRef = useRef(onOpen);
    const [tilesFailed, setTilesFailed] = useState(false);

    onOpenRef.current = onOpen;

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { map, tiles } = createBaseMap(canvas, { scrollWheelZoom: false });
      mapRef.current = map;
      let anyTile = false;
      tiles.once('tileload', () => {
        anyTile = true;
      });
      tiles.on('tileerror', () => {
        if (!anyTile) setTilesFailed(true);
      });
      districtLayerRef.current = L.layerGroup().addTo(map);
      lineLayerRef.current = L.layerGroup().addTo(map);
      fitView(map, []);
      map.on('click focus', () => map.scrollWheelZoom.enable());
      canvas.addEventListener('mouseleave', () => map.scrollWheelZoom.disable());
      const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
      resize.observe(canvas);
      return () => {
        resize.disconnect();
        map.remove();
        mapRef.current = null;
      };
    }, []);

    useEffect(() => {
      const layer = districtLayerRef.current;
      if (!layer) return;
      layer.clearLayers();
      drawDistricts(layer, districts);
    }, [districts]);

    useEffect(() => {
      const layer = lineLayerRef.current;
      if (!layer) return;
      layer.clearLayers();
      shapesRef.current.clear();
      items.forEach((item) => {
        L.polyline(item.points, casingStyle()).addTo(layer);
        const shape = L.polyline(item.points, { ...lineStyle(item.kind, item.status), className: styles.overviewLine });
        shape.bindTooltip(item.name, { sticky: true });
        shape.on('click', () => onOpenRef.current(item));
        shape.addTo(layer);
        shapesRef.current.set(item.id, shape);
      });
    }, [items]);

    useImperativeHandle(ref, () => ({
      focus: (item) => {
        const map = mapRef.current;
        const shape = shapesRef.current.get(item.id);
        if (!map) return;
        canvasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        map.fitBounds(L.latLngBounds(item.points), { padding: [48, 48], maxZoom: 17 });
        if (!shape) return;
        shape.setStyle({ weight: 10 });
        shape.openTooltip(L.latLngBounds(item.points).getCenter());
        window.setTimeout(() => shape.setStyle({ weight: 5 }), FLASH_MS);
      },
    }));

    return (
      <div className={styles.overview}>
        <div ref={canvasRef} className={styles.overviewMap} role="region" aria-label="Все улицы и маршруты на карте" />
        {tilesFailed && <p className={styles.editorWarning}>Подложка карты не загрузилась — проверьте интернет.</p>}
      </div>
    );
  },
);

CleaningMapOverview.displayName = 'CleaningMapOverview';
