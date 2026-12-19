// One mission machine for every sortie kind. The config table says
// what kind of work it is; this builds the objectives, watches the
// plane cross them, and keeps the checklist the HUD reads.

import { makeRng } from './random.js';
import { LANDMARKS } from './world.js';

const LABELS = {
  rings: 'Fly the lit rings', drop: 'Drop the mail sacks',
  photo: 'Photograph the landmarks', scoop: 'Scoop and douse',
  storm: 'Thread the storm gates',
};

export function buildObjectives(sortie, seed) {
  const rng = makeRng(seed);
  const objectives = [];
  const span = sortie.length - 2600;
  for (let i = 0; i < sortie.count; i++) {
    const z = 1300 + (span * (i + 0.5)) / sortie.count + (rng() - 0.5) * 260;
    const kind = sortie.kind === 'scoop' ? (i % 2 === 0 ? 'scoop' : 'douse')
      : sortie.kind === 'storm' || sortie.kind === 'rings' ? 'ring' : sortie.kind;
    objectives.push({
      kind, z,
      // Scoops happen over open water beside the island; the rest over land.
      x: kind === 'scoop' ? (rng() > 0.5 ? 540 : -540) : Math.round((rng() - 0.5) * 330),
      y: kind === 'ring' ? 95 + rng() * 190
        : kind === 'photo' ? 60 + rng() * 70 : 0,
      radius: kind === 'ring' ? 46 : 90,
      label: kind === 'photo' ? LANDMARKS[(seed + i) % LANDMARKS.length]
        : kind === 'drop' ? 'mail circle' : kind === 'scoop' ? 'the lake'
        : kind === 'douse' ? 'the fire line' : `gate ${i + 1}`,
      done: false, missed: false,
    });
  }
  objectives.push({ kind: 'land', z: sortie.length - 700, x: 0, y: 0, radius: 95,
    label: `land at ${sortie.to}`, done: false, missed: false });
  return objectives;
}

export function sortieLabel(sortie) { return LABELS[sortie.kind]; }

// Watch the plane against the next objective. Returns an event string
// when something happens, for banners and sounds.
export function stepMissions(state, dt) {
  const { plane, objectives, stats } = state;
  const next = objectives.find((o) => !o.done && !o.missed);
  if (!next) return null;
  const dz = next.z - plane.z;

  if (next.kind === 'ring') {
    if (Math.abs(dz) < plane.speed * dt + 4) {
      const d = Math.hypot(plane.x - next.x, plane.y - next.y);
      if (d < next.radius) { next.done = true; state.combo++; return 'ring'; }
      next.missed = true; state.combo = 0; return 'missed';
    }
  } else if (next.kind === 'photo') {
    const ceiling = 150 + stats.photoCeiling;
    if (Math.abs(dz) < 130 && Math.abs(plane.x - next.x) < 150 && plane.y < ceiling) {
      next.done = true; state.combo++; return 'photo';
    }
    if (dz < -160) { next.missed = true; state.combo = 0; return 'missed'; }
  } else if (next.kind === 'scoop') {
    if (Math.abs(dz) < 220 && plane.y < 30) {
      state.water = stats.scoopFast ? 100 : Math.min(100, state.water + 55);
      if (state.water >= 100) { next.done = true; return 'scoop'; }
    }
    if (dz < -260) { next.missed = true; return 'missed'; }
  } else if (next.kind === 'douse') {
    if (Math.abs(dz) < 200 && state.water > 0 && state.dropPressed) {
      state.water = 0; next.done = true; state.combo++; return 'douse';
    }
    if (dz < -240) { next.missed = true; state.combo = 0; return 'missed'; }
  } else if (next.kind === 'drop') {
    if (state.dropPressed && Math.abs(dz) < 260) {
      const reach = next.radius * stats.dropRadius;
      if (Math.abs(plane.x - next.x) < reach && Math.abs(dz) < reach + 120) {
        next.done = true; state.combo++; return 'drop';
      }
      return 'drop-wide';
    }
    if (dz < -300) { next.missed = true; state.combo = 0; return 'missed'; }
  }
  return null;
}

export function objectivesDone(objectives) {
  return objectives.filter((o) => o.done).length;
}
