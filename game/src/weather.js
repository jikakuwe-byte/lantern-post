// Storm fronts as a decision, not a palette. Each front is a band of
// weather moving along the route; the briefing shows its ETA against
// your par time and you choose: push now, wait it out, or divert.

export function makeFronts(sortie, choice) {
  const fronts = [];
  for (let i = 0; i < sortie.fronts; i++) {
    const base = sortie.length * (0.38 + 0.24 * i);
    // PUSH meets the front mid-route; WAIT lets it blow past the strip;
    // DIVERT routes around the worst of it at the cost of distance.
    const offset = choice === 'wait' ? -sortie.length * 0.55
      : choice === 'divert' ? sortie.length * 0.30 : 0;
    fronts.push({ z: base + offset, width: 1500, speed: 14 + i * 3, strength: 0.7 + i * 0.25 });
  }
  return fronts;
}

export function frontAt(fronts, z) {
  for (const f of fronts) {
    const d = Math.abs(z - f.z);
    if (d < f.width) return { front: f, depth: 1 - d / f.width };
  }
  return null;
}

export function stepFronts(fronts, dt) {
  for (const f of fronts) f.z -= f.speed * dt; // fronts travel toward home
}

// Gusting crosswind inside a front: two sine frequencies, so it shoves
// in pulses the pilot can read and correct, never white noise.
export function gustAt(time, depth, baseWind) {
  const pulse = Math.sin(time * 0.9) + 0.55 * Math.sin(time * 2.3 + 1.4);
  return baseWind + pulse * 9 * depth;
}

// Minutes until the nearest front reaches the plane, for the briefing
// and (with the radio refit) the HUD.
export function frontEtaMinutes(fronts, planeZ, planeSpeed) {
  let best = null;
  for (const f of fronts) {
    const closing = planeSpeed + f.speed;
    const eta = (f.z - f.width - planeZ) / Math.max(8, closing) / 60;
    if (eta > -2 && (best === null || eta < best)) best = eta;
  }
  return best;
}
