// The coach: sixty seconds of sequential prompts for a first pilot.
// A static HOW TO FLY panel teaches nobody mid-flight, so sortie one
// walks the controls in the order the sky demands them — stick first,
// then throttle, then the gate ahead, then the landing. Each prompt
// retires when the pilot actually does the thing, not on a timer,
// and every prompt is announced to the aria-live status line too.
// After sortie one the coach goes quiet except for two warnings a
// pilot should only ever need once: first stall, first bingo fuel.

export function newCoach() {
  return { step: 0, seenStall: false, seenBingo: false, prompt: null };
}

// The sortie-one sequence. `done(state, frame)` is the action that
// retires the prompt; `after` is the earliest sortie time it may show.
const SEQUENCE = [
  { id: 'stick', after: 0,
    text: '↑ climbs · ↓ dives · ← → bank — or hold the mouse as a stick',
    done: (s, f) => Math.abs(f.pitch) > 0.2 || Math.abs(f.roll) > 0.2 },
  { id: 'throttle', after: 3,
    text: 'E / Q (or the wheel) is throttle — keep her near 80%',
    done: (s, f) => f.throttleDelta !== 0 },
  { id: 'gate', after: 6,
    text: 'Thread the lit gate ahead — the gold ring is the next one',
    done: (s) => s.objectives.some((o) => o.done) },
  { id: 'camera', after: 12,
    text: 'C swaps chase and cockpit cameras · P pauses · M mutes',
    done: (s, f, pressed) => pressed.camera },
  { id: 'land', after: 0, nearStrip: true,
    text: 'Strip ahead: ease the throttle back, flare, and kiss it',
    done: (s) => Boolean(s.plane.landed || s.plane.crashed) },
];

// Advance the coach one frame. Returns the prompt to draw, or null.
// `pressed` carries one-shot flags ({camera}) the frame already used.
export function stepCoach(coach, state, frame, pressed = {}) {
  const plane = state.plane;
  if (!plane || state.screen !== 'flight') { coach.prompt = null; return null; }

  // Once-ever warnings outrank the sequence.
  if (plane.stallWarn && !coach.seenStall) {
    coach.seenStall = true;
    coach.prompt = 'STALL — nose down, throttle up, she forgives you';
    return coach.prompt;
  }
  const bingo = state.stats && plane.fuel < state.stats.fuelCap * 0.22;
  if (bingo && !coach.seenBingo) {
    coach.seenBingo = true;
    coach.prompt = 'FUEL BINGO — the strip is the only errand left';
    return coach.prompt;
  }

  if (state.career.sortieIndex > 0) { coach.prompt = null; return null; }
  const step = SEQUENCE[coach.step];
  if (!step) { coach.prompt = null; return null; }
  if (step.done(state, frame, pressed)) {
    coach.step++;
    return stepCoach(coach, state, frame, pressed);
  }
  const stripNear = state.sortie.length - 1500 - plane.z < 1400;
  if (plane.time < step.after || (step.nearStrip && !stripNear)) {
    coach.prompt = null;
    return null;
  }
  coach.prompt = step.text;
  return coach.prompt;
}

export function coachProgress(coach) {
  return { step: Math.min(coach.step, SEQUENCE.length), total: SEQUENCE.length };
}

// Sortie one is the only taught sortie; later sorties keep just the
// two once-ever warnings. The HUD asks this before reserving space.
export function coachActive(coach, state) {
  return Boolean(coach && coach.prompt && state.screen === 'flight');
}
