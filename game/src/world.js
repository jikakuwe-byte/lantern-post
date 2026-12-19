// The archipelago the mail flies over: a chain of islands along +z,
// each sortie a leg between two strips. The world is a pure function of
// position, so physics and rendering always agree about the ground.

import { hash2 } from './random.js';

// Half-width of land at distance z. Islands swell and pinch; near the
// strips (z near 0 and near the sortie length) the land is wide and flat.
export function landHalfWidth(z, length) {
  const endTaper = Math.min(1, Math.min(z, length - z) / 900 + 0.35);
  const swell = 330 + 190 * Math.sin(z / 2100) + 90 * Math.sin(z / 733 + 1.7);
  return Math.max(120, swell * endTaper);
}

// Ground height: low rolling island, flattened on the approach corridors.
export function groundHeight(x, z, length) {
  const half = landHalfWidth(z, length);
  if (Math.abs(x) > half) return 0; // sea
  const corridor = Math.min(1, Math.min(z, length - z) / 1100);
  const hills = 26 + 34 * Math.sin(z / 640 + x / 900) + 18 * Math.sin(z / 211 - x / 377);
  const edge = 1 - Math.pow(Math.abs(x) / half, 3);
  return Math.max(2, hills * edge * corridor);
}

export function isSea(x, z, length) {
  return Math.abs(x) > landHalfWidth(z, length);
}

// Scenery for one ground segment, chosen by hash so it is stable:
// a town cluster, pine stands, fields, or bare shore.
export function segmentScenery(seg) {
  const r = hash2(seg, 77);
  if (r < 0.16) return 'town';
  if (r < 0.52) return 'pines';
  if (r < 0.78) return 'fields';
  return 'shore';
}

export const FIELD_COLORS = ['#2e6b4f', '#3a7d4a', '#8a9a3c', '#c2a14d', '#27604a', '#4d8a52'];

// Named places along the chain, used for photo landmarks and the map.
export const LANDMARKS = [
  'the lighthouse', 'the drowned chapel', 'the salt pans', 'the windmill',
  'the whale ribs', 'the signal tower', 'the glasshouse', 'the old fort',
];
