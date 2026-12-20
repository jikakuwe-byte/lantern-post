// Deterministic screenshot scenes. Each one puts the real game into a
// mid-action state — banking toward a lit gate with the front ahead,
// short final in the cockpit, the settle-and-refit sheet, the logbook —
// and lets the normal renderer draw it. Nothing is composited. The
// feedback layer is staged the same way: a spark burst still hanging
// on the gate just flown, contrail puffs behind the wingtips and a
// score popup caught mid-rise, placed by index maths rather than
// chance so the scene is the same every render.

function plantParticles(state, kind, cx, cy, cz, count, spread) {
  let placed = 0;
  for (const p of state.juice.particles) {
    if (placed >= count) break;
    if (p.life > 0) continue;
    const i = placed;
    const angle = i * 2.399963; // golden angle: even, repeatable scatter
    const radius = spread * (0.25 + 0.75 * ((i * 37) % 10) / 10);
    p.kind = kind;
    p.x = cx + Math.cos(angle) * radius;
    p.y = cy + Math.sin(angle) * radius * 0.72;
    p.z = cz + ((i * 53) % 17 - 8) * 6;
    p.vx = Math.cos(angle) * 20;
    p.vy = Math.sin(angle) * 14;
    p.vz = 0;
    p.maxLife = 1.4;
    p.life = 0.55 + ((i * 29) % 10) / 14;
    p.seed = ((i * 41) % 10) / 10;
    placed++;
  }
}

function plantContrail(state) {
  const plane = state.plane;
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? 46 : -46;
    plantParticles(state, 'contrail',
      plane.x + side, plane.y - 2 - i * 0.7, plane.z - 60 - i * 42, 1, 4);
  }
}

function plantPopup(state, text, color, age) {
  state.juice.popups.push({ text, color, age });
}

export function applyShot(state, name, startSortie) {
  state.shotMode = name;
  if (name === 'cover') {
    state.career.sortieIndex = 5; // The Squall Ledger: two fronts
    state.career.cash = 1180;
    state.career.refitsOwned = ['tank', 'lanterns', 'rack'];
    startSortie(state, 'push');
    const gate = state.objectives[2];
    state.objectives[0].done = true;
    state.objectives[1].done = true;
    state.combo = 2;
    Object.assign(state.plane, {
      x: gate.x - 24, y: gate.y + 10, z: gate.z - 500, speed: 55,
      bank: 0.2, pitch: 0.14, throttle: 0.84, heading: 47, time: 96,
      fuel: state.stats.fuelCap * 0.66,
    });
    state.fronts[0].z = state.plane.z + 2350;
    // Gate two's sparkle still in the air behind her, the score for
    // it mid-rise, contrail streaming: feedback caught mid-event.
    const flown = state.objectives[1];
    plantParticles(state, 'spark', flown.x, flown.y, state.plane.z + 90, 38, 54);
    plantContrail(state);
    plantPopup(state, '+49  GATE 2/6 · COMBO ×2', '#ffd98a', 0.42);
    state.banner = 'FRONT AHEAD — PUSH OR DIVERT?';
    state.bannerUntil = Infinity;
    state.camera = 'chase';
    state.screen = 'flight';
  } else if (name === 'approach') {
    state.career.sortieIndex = 8; // Everyone Home
    state.career.cash = 2610;
    state.career.refitsOwned = ['tank', 'winglets', 'gear', 'flaps', 'lanterns', 'rack'];
    startSortie(state, 'push');
    state.objectives.forEach((o, i) => { if (i < 8) o.done = true; });
    state.combo = 8;
    Object.assign(state.plane, {
      x: 16, y: 92, z: state.sortie.length - 2450, speed: 42,
      bank: -0.08, pitch: -0.1, throttle: 0.36, heading: 42, time: 201,
      fuel: state.stats.fuelCap * 0.31,
    });
    state.fronts.forEach((f) => { f.z = state.plane.z - 4000; });
    plantContrail(state);
    plantPopup(state, '8/8 OBJECTIVES · COMBO ×8', '#7ee08a', 0.5);
    state.banner = 'SHORT FINAL — COMMIT OR GO AROUND?';
    state.bannerUntil = Infinity;
    state.camera = 'cockpit';
    state.screen = 'flight';
  } else if (name === 'refit') {
    state.career.sortieIndex = 4;
    state.career.cash = 1492;
    state.career.reputation = 4.2;
    state.career.refitsOwned = ['tank', 'rack'];
    startSortie(state, 'push');
    state.objectives.forEach((o) => { o.done = true; });
    Object.assign(state.plane, {
      x: 0, y: 170, z: state.sortie.length - 3200, speed: 47,
      bank: 0.1, pitch: 0.05, throttle: 0.6, heading: 42, time: 174,
    });
    state.result = { landed: { grade: 'Butter' }, done: 7, total: 8 };
    state.settled = {
      net: 512,
      lines: [
        { label: 'Contract: Ember Flats to Port Anise', amount: 240 },
        { label: 'Objectives 7/7', amount: 343 },
        { label: 'On time, lanterns still lit', amount: 55 },
        { label: 'Flew the front instead of waiting', amount: 41 },
        { label: 'Landing: butter', amount: 60 },
        { label: 'Fuel burned', amount: -118 },
        { label: 'Canvas, plugs and pride (repairs)', amount: -109 },
      ],
    };
    state.offers = [
      { id: 'winglets', name: 'Winglets', blurb: 'fuel burn -20%' },
      { id: 'lanterns', name: 'Storm Lanterns', blurb: 'see farther inside a front' },
      { id: 'gear', name: 'Sprung Gear', blurb: 'firm landings cost no repair' },
    ];
    state.screen = 'settle';
  } else if (name === 'logbook') {
    state.career.sortieIndex = 8;
    state.career.cash = 3186;
    state.career.reputation = 4.4;
    state.career.score = 2847;
    state.career.airframeId = 'albatross';
    state.career.refitsOwned = ['tank', 'winglets', 'gear', 'flaps', 'lanterns', 'rack', 'engine', 'compass'];
    state.career.log = [
      { sortie: 'First Lanterns', done: 5, total: 5, grade: 'Butter', net: 238, choice: 'push', frontMinutes: 0, time: 141, par: 150 },
      { sortie: 'Mail for the Lighthouse', done: 3, total: 3, grade: 'Smooth', net: 264, choice: 'push', frontMinutes: 0, time: 149, par: 160 },
      { sortie: 'The Photographer', done: 4, total: 4, grade: 'Butter', net: 331, choice: 'push', frontMinutes: 0.8, time: 164, par: 170 },
      { sortie: 'Water for the Fire Line', done: 2, total: 3, grade: 'Firm', net: 196, choice: 'wait', frontMinutes: 0, time: 188, par: 175 },
      { sortie: 'Medicine Run', done: 7, total: 7, grade: 'Butter', net: 512, choice: 'push', frontMinutes: 0.7, time: 176, par: 185 },
      { sortie: 'The Squall Ledger', done: 6, total: 6, grade: 'Smooth', net: 548, choice: 'push', frontMinutes: 1.6, time: 201, par: 195 },
      { sortie: 'Night Ferry Post', done: 5, total: 5, grade: 'Butter', net: 571, choice: 'push', frontMinutes: 1.1, time: 193, par: 200 },
      { sortie: 'The Long Dark', done: 5, total: 6, grade: 'Smooth', net: 489, choice: 'push', frontMinutes: 1.4, time: 222, par: 215 },
      { sortie: 'Everyone Home', done: 8, total: 8, grade: 'Butter', net: 804, choice: 'push', frontMinutes: 2.2, time: 224, par: 230 },
    ];
    startSortie(state, 'push');
    // A recorder trace with a storm dip in the middle.
    state.plane.recorder = Array.from({ length: 220 }, (_, i) => {
      const t = i / 219;
      return {
        t: t * 214,
        alt: 150 + Math.sin(t * 9) * 70 + Math.sin(t * 23) * 22 - (t > 0.45 && t < 0.62 ? 55 : 0),
        spd: 47 + Math.sin(t * 7 + 1) * 9 - (t > 0.45 && t < 0.62 ? 8 : 0),
      };
    });
    Object.assign(state.plane, { x: 0, y: 180, z: 4200, speed: 50, bank: 0.06, heading: 42 });
    state.screen = 'logbook';
  }
}
