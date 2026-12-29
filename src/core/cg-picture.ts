import type { LayoutDef, SlotPos } from './layouts';

export const cgGrid = (xs: readonly number[], ys: readonly number[], z: number): readonly SlotPos[] =>
  ys.flatMap((y) => xs.map((x) => ({ x, y, z })));

export const cgPts = (coords: readonly (readonly [number, number])[], z: number): readonly SlotPos[] =>
  coords.map(([x, y]) => ({ x, y, z }));

const span = (text: string): readonly number[] => {
  const [from = 0, to = from] = text.split('-').map(Number);
  return Array.from({ length: (to - from) / 2 + 1 }, (_, i) => from + i * 2);
};
const layerSlots = (layer: string, z: number): LayoutDef['slots'] =>
  layer.split(' ').flatMap((row) => {
    const [y = '', places = ''] = row.split(':');
    return cgGrid(places.split(',').flatMap(span), [Number(y)], z);
  });
type Mix = readonly [number, number, number];
/** One text per layer, the lowest first: "row:places", as in "0:5-9 2:3,11". A tile is two rows and two places wide. */
export const picture = (id: string, name: string, mix: Mix, ...layers: readonly string[]): LayoutDef => ({
  id,
  name,
  mix,
  cols: 8,
  rows: 5,
  upright: true,
  slots: layers.flatMap(layerSlots),
});
