import { useCallback, useState } from 'react';
import type { MapPoint } from '@/types';

const LIMIT = 200;

interface History {
  past: MapPoint[][];
  present: MapPoint[];
  future: MapPoint[][];
}

const samePoints = (a: MapPoint[], b: MapPoint[]) =>
  a.length === b.length && a.every(([lat, lon], index) => lat === b[index][0] && lon === b[index][1]);

export const useLineHistory = (initial: MapPoint[]) => {
  const [history, setHistory] = useState<History>({ past: [], present: initial, future: [] });

  const set = useCallback((next: MapPoint[]) => {
    setHistory((current) =>
      samePoints(current.present, next)
        ? current
        : { past: [...current.past, current.present].slice(-LIMIT), present: next, future: [] },
    );
  }, []);

  const undo = useCallback(() => {
    setHistory((current) =>
      current.past.length
        ? {
            past: current.past.slice(0, -1),
            present: current.past[current.past.length - 1],
            future: [current.present, ...current.future],
          }
        : current,
    );
  }, []);

  const redo = useCallback(() => {
    setHistory((current) =>
      current.future.length
        ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) }
        : current,
    );
  }, []);

  return {
    points: history.present,
    set,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
};
