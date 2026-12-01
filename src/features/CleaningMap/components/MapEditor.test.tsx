import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MapEditor } from './MapEditor';

const size = (value: number) => ({ configurable: true, get: () => value });

describe('Карта для рисования линии', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', size(640));
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', size(400));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    vi.unstubAllGlobals();
  });

  it('плитки OpenStreetMap запрашиваются с адресом админки, иначе сервер карт их блокирует', async () => {
    const { container } = render(
      <MapEditor
        districts={[]}
        others={[]}
        points={[
          [42.876, 74.59],
          [42.877, 74.6],
        ]}
        kind="street"
        status="planned"
        onChange={() => undefined}
      />,
    );

    await waitFor(() => expect(container.querySelectorAll('img.leaflet-tile').length).toBeGreaterThan(0));
    const tiles = Array.from(container.querySelectorAll<HTMLImageElement>('img.leaflet-tile'));
    tiles.forEach((tile) => {
      expect(tile.src).toMatch(/^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/);
      expect(tile.referrerPolicy).toBe('strict-origin-when-cross-origin');
    });
  });
});
