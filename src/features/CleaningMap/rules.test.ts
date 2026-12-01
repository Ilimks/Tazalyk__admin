import { describe, expect, it } from 'vitest';
import { districtAt, formatLength, lineLength, roundPoint } from './rules';
import type { DistrictShape } from '@/types';

const square = (id: DistrictShape['id'], lat: number, lon: number): DistrictShape => ({
  id,
  name: id,
  name_ky: id,
  rings: [
    [
      [lat, lon],
      [lat, lon + 0.1],
      [lat + 0.1, lon + 0.1],
      [lat + 0.1, lon],
    ],
  ],
});

const districts = [square('leninsky', 42.8, 74.5), square('sverdlovsky', 42.8, 74.6)];

describe('Правила карты очистки', () => {
  it('район определяется по точке внутри его границы', () => {
    expect(districtAt([42.85, 74.55], districts)).toBe('leninsky');
    expect(districtAt([42.85, 74.65], districts)).toBe('sverdlovsky');
    expect(districtAt([42.5, 74.55], districts)).toBeNull();
  });

  it('учитываются все части района', () => {
    const withExclave: DistrictShape = {
      ...square('pervomaisky', 42.9, 74.5),
      rings: [...square('pervomaisky', 42.9, 74.5).rings, ...square('pervomaisky', 42.6, 74.3).rings],
    };
    expect(districtAt([42.65, 74.35], [withExclave])).toBe('pervomaisky');
  });

  it('длина линии в метрах и километрах', () => {
    expect(lineLength([])).toBe(0);
    expect(lineLength([[42.87, 74.59]])).toBe(0);
    const km = lineLength([
      [42.87, 74.59],
      [42.879, 74.59],
    ]);
    expect(km).toBeGreaterThan(990);
    expect(km).toBeLessThan(1010);
    expect(formatLength(420.4)).toBe('420 м');
    expect(formatLength(1234)).toBe('1,2 км');
  });

  it('точки округляются до шести знаков', () => {
    expect(roundPoint([42.874612345, 74.580123456])).toEqual([42.874612, 74.580123]);
  });
});
