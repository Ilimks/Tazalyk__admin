import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useLineHistory } from './useLineHistory';
import type { MapPoint } from '@/types';

const A: MapPoint = [42.87, 74.59];
const B: MapPoint = [42.88, 74.6];
const C: MapPoint = [42.89, 74.61];

describe('История линии', () => {
  it('отменяет и возвращает шаги по порядку', () => {
    const { result } = renderHook(() => useLineHistory([A]));
    act(() => result.current.set([A, B]));
    act(() => result.current.set([A, B, C]));
    expect(result.current.canUndo).toBe(true);

    act(() => result.current.undo());
    expect(result.current.points).toEqual([A, B]);
    act(() => result.current.undo());
    expect(result.current.points).toEqual([A]);
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.redo());
    expect(result.current.points).toEqual([A, B]);
    expect(result.current.canRedo).toBe(true);
  });

  it('новое действие после отмены стирает «вернуть», одинаковые точки не копятся', () => {
    const { result } = renderHook(() => useLineHistory([]));
    act(() => result.current.set([A]));
    act(() => result.current.undo());
    act(() => result.current.set([B]));
    expect(result.current.canRedo).toBe(false);
    act(() => result.current.set([B]));
    act(() => result.current.undo());
    expect(result.current.points).toEqual([]);
  });
});
