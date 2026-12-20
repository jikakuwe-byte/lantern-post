// The self-test: an autopilot bound by the same stick limits a pilot
// flies with, run over the real flight model before every revision.
// It proves the first sortie can still be flown end to end — climb,
// gates, descent, a graded landing — and that the ledger invariants
// hold (fuel and damage never negative, score never runs backwards).
// Open the game with ?test=1 and the verdict lands in the page title.

import { SORTIES } from './config.js';
import { newCareer, planeStats, settleSortie, applySettle } from './career.js';
import { newPlane, stepPlane, damageTotal } from './flight-model.js';
import { buildObjectives } from './missions.js';
import { validateSave } from './save.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Steer toward a point with ordinary stick inputs: roll banks toward
// the target's side, pitch holds a target altitude, throttle is set
// by nudging it the way the E/Q keys do. No teleporting, ever.
export function autopilot(plane, target, targetAlt, targetThrottle) {
  const dx = target.x - plane.x;
  const roll = clamp(dx / 90 - plane.bank * 0.6, -1, 1);
  const pitch = clamp((targetAlt - plane.y) / 55 - plane.vy * 0.05, -1, 1);
  const throttleDelta = clamp((targetThrottle - plane.throttle) * 4, -1, 1);
  return { pitch, roll, throttleDelta, pressed: 0 };
}

export function selfTest() {
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: Boolean(ok) });
  const career = newCareer();
  const sortie = SORTIES[0];
  const stats = planeStats(career);
  const plane = newPlane(stats);
  const objectives = buildObjectives(sortie, 7);
  check('objectives built', objectives.length > 2);
  check('landing is the last objective',
    objectives[objectives.length - 1].kind === 'land');

  // Fly the sortie: chase each gate in turn, then the strip.
  const gates = objectives.filter((o) => o.kind !== 'land');
  let gateIndex = 0;
  let minFuel = plane.fuel;
  let maxDamage = 0;
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 420 && !plane.landed && !plane.crashed; step++) {
    const gate = gates[gateIndex];
    const onFinal = !gate || plane.z > sortie.length - 2600;
    const target = onFinal ? { x: 0 } : gate;
    const alt = onFinal
      ? Math.max(4, (sortie.length - plane.z) * 0.055)
      : gate.y;
    const throttle = onFinal ? 0.42 : 0.86;
    const frame = autopilot(plane, target, alt, throttle);
    stepPlane(plane, frame, { wind: sortie.wind, length: sortie.length, stats }, dt);
    if (gate && Math.abs(plane.z - gate.z) < 26
      && Math.abs(plane.x - gate.x) < 70 && Math.abs(plane.y - gate.y) < 70) {
      gate.done = true;
      gateIndex++;
    } else if (gate && plane.z > gate.z + 120) {
      gateIndex++; // missed cleanly; the ledger, not the test, minds
    }
    minFuel = Math.min(minFuel, plane.fuel);
    maxDamage = Math.max(maxDamage, damageTotal(plane));
  }
  const done = gates.filter((o) => o.done).length;
  check('reached the strip', plane.z > sortie.length - 1600);
  check('landed, not crashed', plane.landed && !plane.crashed);
  check('flew at least half the gates', done >= Math.ceil(gates.length / 2));
  check('fuel never negative', minFuel >= 0);
  check('damage bounded', maxDamage < 200);

  // The settle sheet must move cash and score the honest way.
  const result = {
    landed: plane.landed || { grade: 'Firm' }, done, total: objectives.length,
    time: plane.time, frontMinutes: 0, choice: 'push',
    fuelBurned: stats.fuelCap - plane.fuel, plane,
  };
  const scoreBefore = career.score;
  const settled = settleSortie(career, sortie, result);
  applySettle(career, sortie, settled, result);
  check('settle lines sum to net',
    settled.lines.reduce((sum, l) => sum + l.amount, 0) === settled.net);
  check('score never runs backwards', career.score >= scoreBefore);
  check('reputation inside 0..5', career.reputation >= 0 && career.reputation <= 5);

  // A corrupt save must degrade to a fresh career, never a crash.
  check('corrupt save refused', validateSave({ v: 1, career: 'nope' }) === null);
  check('foreign save refused', validateSave({ v: 99, career: {} }) === null);
  const resumed = validateSave({
    v: 1,
    career: {
      sortieIndex: 99, cash: 'rich', reputation: 42, score: -5,
      airframeId: 'zeppelin', refitsOwned: ['tank', 'tank', 'warp'],
      log: [{ sortie: 'First Lanterns', net: 238, grade: 'Butter' }, { sortie: 'Nope' }],
    },
  });
  check('save clamped to the real career',
    resumed && resumed.sortieIndex === SORTIES.length - 1
    && resumed.reputation === 5 && resumed.score === 0
    && resumed.refitsOwned.length === 1 && resumed.log.length === 1);

  const passed = checks.filter((c) => c.ok).length;
  return {
    pass: passed === checks.length,
    passed,
    total: checks.length,
    gates: `${done}/${gates.length}`,
    grade: plane.landed ? plane.landed.grade : 'none',
    checks,
  };
}
