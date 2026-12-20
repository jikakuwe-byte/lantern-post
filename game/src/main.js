// Lantern Post — fly the night mail through the storm fronts.
// Nine sorties, three airframes, eighteen refits, graded landings and
// a career logbook. This file is the state machine that ties the
// flight model, missions, weather, career and renderer together.

import { SORTIES, VIEW } from './config.js';
import { makeInput, PRESS } from './input.js';
import { makeAudio } from './audio.js';
import { newPlane, stepPlane, stormWear } from './flight-model.js';
import { buildObjectives, stepMissions, objectivesDone } from './missions.js';
import { makeFronts, frontAt, stepFronts, gustAt } from './weather.js';
import { newCareer, planeStats, settleSortie, applySettle, refitOffers } from './career.js';
import { drawWorld } from './render.js';
import { drawHud, drawTitle, drawBriefing, drawSettle, drawLogbook } from './hud.js';
import { newCoach, stepCoach } from './coach.js';
import { bankFeats } from './feats.js';
import { newJuice, burst, popup, shake, stepJuice } from './juice.js';
import {
  loadSettings, saveSettings, toggleSetting, applySettings, drawPausePanel,
} from './settings.js';
import { applyShot } from './shots.js';
import { loadCareer, saveCareer, eraseCareer } from './save.js';
import { selfTest } from './selftest.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = makeInput(canvas);
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

function newState() {
  return {
    screen: 'title', time: 0, seed, career: newCareer(),
    sortie: SORTIES[0], plane: null, objectives: [], fronts: [],
    stats: null, camera: 'chase', choice: 'push', combo: 0,
    water: 0, sacks: 0, dropPressed: false, banner: null, bannerUntil: 0,
    bannerColor: null, frontMinutes: 0, startFuel: 0, settled: null,
    offers: [], result: null, endTimer: 0, paused: false, shotMode: null,
    warnCooldown: 0, coach: newCoach(), lastCoachPrompt: null,
    juice: newJuice(), settings: loadSettings(false), savedCareer: null,
  };
}

const state = newState();

function startSortie(s, choice) {
  s.sortie = SORTIES[s.career.sortieIndex];
  s.choice = choice;
  s.stats = planeStats(s.career);
  s.plane = newPlane(s.stats);
  s.startFuel = s.plane.fuel;
  s.objectives = buildObjectives(s.sortie, s.seed + s.career.sortieIndex * 101);
  s.fronts = makeFronts(s.sortie, choice);
  s.combo = 0;
  s.water = 0;
  s.sacks = s.objectives.filter((o) => o.kind === 'drop').length;
  s.frontMinutes = 0;
  s.endTimer = 0;
  s.banner = null;
  if (choice === 'wait') s.plane.time = 35; // the clock ran while you waited
  if (choice === 'divert') s.plane.fuel -= 12; // the long way burns fuel
}

function showBanner(text, seconds = 2.6, color = null) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
  state.bannerColor = color;
}

function finishSortie() {
  const plane = state.plane;
  const landObjective = state.objectives[state.objectives.length - 1];
  if (plane.landed) landObjective.done = true;
  state.result = {
    landed: plane.landed, crashReason: plane.crashed,
    done: objectivesDone(state.objectives.filter((o) => o.kind !== 'land')),
    total: state.objectives.length, time: plane.time,
    frontMinutes: state.frontMinutes, choice: state.choice,
    fuelBurned: Math.max(0, state.startFuel - plane.fuel), plane,
  };
  state.settled = settleSortie(state.career, state.sortie, state.result);
  applySettle(state.career, state.sortie, state.settled, state.result);
  if (state.career.sortieIndex >= SORTIES.length - 1) state.career.finished = true;
  saveCareer(state.career, state.shotMode);
  state.savedCareer = state.career;
  state.freshFeats = bankFeats(state.career);
  state.offers = refitOffers(state.career, state.seed);
  state.screen = 'settle';
  if (plane.landed) audio.landed(plane.landed.grade);
  else audio.crash();
  const featNote = state.freshFeats && state.freshFeats.length > 0
    ? ` Feat earned: ${state.freshFeats.map((f) => f.name).join(', ')}.` : '';
  statusEl.textContent = (plane.landed
    ? `${plane.landed.grade} landing. Net ${state.settled.net}.`
    : 'The mail swims tonight.') + featNote;
}

function stepFlight(frame, dt) {
  const plane = state.plane;
  if (state.settings.invertPitch) frame = { ...frame, pitch: -frame.pitch };
  state.dropPressed = Boolean(frame.pressed & PRESS.drop);
  if (frame.pressed & PRESS.camera) {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
  }
  const prompt = stepCoach(state.coach, state, frame,
    { camera: Boolean(frame.pressed & PRESS.camera) });
  if (prompt && prompt !== state.lastCoachPrompt) {
    state.lastCoachPrompt = prompt;
    statusEl.textContent = prompt;
  }
  stepFronts(state.fronts, dt);
  const inside = frontAt(state.fronts, plane.z);
  plane.inFront = inside ? inside.depth * inside.front.strength : 0;
  if (plane.inFront > 0.25) state.frontMinutes += dt / 60;
  plane.gust = gustAt(state.time, plane.inFront, 0);
  const assistFactor = state.settings.assist ? 0.5 : 1;
  const wind = (state.sortie.wind + plane.gust * 0.4) * assistFactor;

  const event = stepPlane(plane, frame, {
    wind, length: state.sortie.length, stats: state.stats,
  }, dt);
  stormWear(plane, plane.inFront, dt, state.stats.toughness);

  const target = state.objectives.find((o) => !o.done && !o.missed);
  const missionEvent = stepMissions(state, dt);
  const pay = 34 + state.stats.objectiveBonus;
  const doneCount = objectivesDone(state.objectives.filter((o) => o.kind !== 'land'));
  const workCount = state.objectives.length - 1;
  if (missionEvent === 'ring') {
    audio.ring(); showBanner(`GATE CLEAN — COMBO ×${state.combo}`);
    if (target) burst(state, 'spark', target.x, target.y, target.z, 42, 34);
    popup(state, `+${pay}  GATE ${doneCount}/${workCount} · COMBO ×${state.combo}`);
  } else if (missionEvent === 'photo') {
    audio.photo(); showBanner('PHOTOGRAPHED — THE PAPER WILL LOVE IT');
    if (target) burst(state, 'spark', target.x, target.y + 60, target.z, 26, 22);
    popup(state, `+${pay}  PHOTOGRAPHED · COMBO ×${state.combo}`, '#bfe8ff');
  } else if (missionEvent === 'drop') {
    audio.drop(); state.sacks--; showBanner('SACK AWAY — RIGHT ON THE CIRCLE');
    if (target) burst(state, 'dust', target.x, 4, target.z, 30, 20);
    popup(state, `+${pay}  SACK DELIVERED · COMBO ×${state.combo}`);
  } else if (missionEvent === 'drop-wide') {
    audio.missed(); showBanner('WIDE — THE SACK IS IN THE LONG GRASS', 2.6, '#ffb03c');
    popup(state, 'WIDE — NO PAY FOR THAT ONE', '#ffb03c');
  } else if (missionEvent === 'scoop') {
    audio.ring(); showBanner('TANK FULL — NOW THE FIRE LINE');
    burst(state, 'steam', plane.x, 6, plane.z, 24, 18);
    popup(state, 'TANK FULL — 100%', '#7fd4ff');
  } else if (missionEvent === 'douse') {
    audio.drop(); showBanner('DOUSED — STEAM AND APPLAUSE');
    if (target) burst(state, 'steam', target.x, 14, target.z, 48, 26);
    popup(state, `+${pay}  FIRE OUT · COMBO ×${state.combo}`, '#bfe8ff');
  } else if (missionEvent === 'missed') {
    audio.missed(); showBanner('MISSED — THE LEDGER NOTICES', 2.6, '#ffb03c');
    popup(state, 'MISSED — COMBO LOST', '#ff8a7a');
  }

  if (plane.stallWarn && state.time > state.warnCooldown) {
    audio.warn();
    state.warnCooldown = state.time + 1.1;
  }
  if (event === 'scrape') {
    audio.scrape(); showBanner('SCRAPE — CANVAS PAYS FOR THAT', 2.6, '#ff6b5e');
    burst(state, 'smoke', plane.x, plane.y, plane.z, 18, 16);
    shake(state, 0.55);
  }

  const stripAhead = state.sortie.length - 1500 - plane.z;
  if (stripAhead > 0 && stripAhead < 900 && !state.stripAnnounced) {
    state.stripAnnounced = true;
    showBanner(`STRIP AHEAD — ${state.sortie.to.toUpperCase()}`, 3.2);
  }

  if ((plane.landed || plane.crashed) && state.endTimer === 0) {
    state.endTimer = 1.6;
    if (plane.landed) {
      showBanner(`${plane.landed.grade.toUpperCase()} LANDING`, 3.2, '#7ee08a');
      burst(state, 'dust', plane.x, 3, plane.z, 36, 22);
      popup(state, `${plane.landed.grade.toUpperCase()} LANDING`, '#7ee08a');
      if (plane.landed.grade === 'Hard') shake(state, 0.7);
    } else {
      burst(state, 'smoke', plane.x, plane.y, plane.z, 60, 30);
      shake(state, 1);
    }
  }
  if (state.endTimer > 0) {
    state.endTimer -= dt;
    plane.speed = Math.max(0, plane.speed - 22 * dt);
    if (state.endTimer <= 0) finishSortie();
  }
  audio.update(plane, true);
}

function handleScreenInput(frame) {
  const pressed = frame.pressed;
  if (pressed & PRESS.mute) {
    state.settings.muted = audio.toggleMute();
    saveSettings(state.settings);
  }
  if (state.paused && state.screen === 'flight') {
    const picks = [PRESS.one, PRESS.two, PRESS.three, PRESS.four, PRESS.five];
    picks.forEach((bit, index) => {
      if (pressed & bit) {
        const row = toggleSetting(state, index);
        if (row) {
          applySettings(state, audio);
          statusEl.textContent = `${row.name}: ${state.settings[row.key] ? 'on' : 'off'}.`;
        }
      }
    });
    return;
  }
  if (state.screen === 'title') {
    if ((pressed & PRESS.erase) && state.savedCareer) {
      eraseCareer(state.shotMode);
      state.career = newCareer();
      state.savedCareer = null;
      state.sortie = SORTIES[0];
      startSortie(state, 'push');
      statusEl.textContent = 'Save erased. A fresh career waits.';
    } else if (pressed & (PRESS.confirm | PRESS.one)) {
      state.screen = 'briefing';
      audio.start();
    }
  } else if (state.screen === 'briefing') {
    const noFront = state.sortie.fronts === 0;
    let choice = null;
    if (pressed & (PRESS.one | PRESS.confirm)) choice = 'push';
    else if ((pressed & PRESS.two) && !noFront) choice = 'wait';
    else if ((pressed & PRESS.three) && !noFront) choice = 'divert';
    if (choice) {
      startSortie(state, choice);
      state.stripAnnounced = false;
      state.screen = 'flight';
      showBanner(choice === 'push' ? 'PUSHING — LANTERNS LIT'
        : choice === 'wait' ? 'WAITED IT OUT — CALM SKY' : 'DIVERTING AROUND THE FRONT', 3);
      statusEl.textContent = `Sortie ${state.career.sortieIndex + 1}: ${state.sortie.name}`;
    }
  } else if (state.screen === 'settle') {
    if (state.career.sortieIndex >= SORTIES.length - 1) {
      if (pressed & PRESS.confirm) state.screen = 'logbook';
    } else {
      const pick = (pressed & PRESS.one) ? 0 : (pressed & PRESS.two) ? 1
        : (pressed & PRESS.three) ? 2 : -1;
      if (pick >= 0 && state.offers[pick]) {
        state.career.refitsOwned.push(state.offers[pick].id);
        state.career.sortieIndex++;
        state.sortie = SORTIES[state.career.sortieIndex];
        saveCareer(state.career, state.shotMode);
        state.savedCareer = state.career;
        state.screen = 'briefing';
      }
    }
  } else if (state.screen === 'logbook') {
    if (pressed & PRESS.confirm) {
      const fresh = newState();
      Object.assign(state, fresh);
      startSortie(state, 'push');
      state.screen = 'title';
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, state);
  if (state.screen === 'flight') drawHud(ctx, state);
  else if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'briefing') drawBriefing(ctx, state);
  else if (state.screen === 'settle') drawSettle(ctx, state);
  else if (state.screen === 'logbook') drawLogbook(ctx, state);
  if (state.paused && state.screen === 'flight') drawPausePanel(ctx, state);
}

// Boot: resume the saved career when there is one (never in shot
// mode, so screenshots cannot inherit a pilot's ledger), then a
// backdrop sortie so the title sits over the archipelago.
const shotParam = params.get('shot');
if (!shotParam) {
  const resumed = loadCareer(false);
  if (resumed) {
    state.career = resumed;
    state.savedCareer = resumed;
    state.sortie = SORTIES[resumed.sortieIndex];
  }
}
if (params.get('test')) {
  const verdict = selfTest();
  window.__lanternTest = verdict;
  document.title = `LANTERN POST TEST ${verdict.pass ? 'PASS' : 'FAIL'} `
    + `${verdict.passed}/${verdict.total} gates ${verdict.gates} ${verdict.grade}`;
}
startSortie(state, 'push');
Object.assign(state.plane, { x: -30, y: 205, z: 2600, speed: 49, bank: 0.22, heading: 47 });
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot, startSortie);
  // Screenshots must not inherit a pilot's saved toggles.
  state.settings = loadSettings(true);
}
applySettings(state, audio);

// A hidden tab should not fly the plane into the sea: pause on hide.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'flight' && !state.shotMode) {
    state.paused = true;
  }
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  state.time += elapsed;
  const polled = input.poll();
  if ((polled.pressed & (PRESS.pause | PRESS.help)) && state.screen === 'flight') {
    state.paused = !state.paused;
  }
  if (!state.shotMode) {
    handleScreenInput(polled);
    if (state.screen === 'flight' && !state.paused) {
      accumulator += elapsed;
      let first = true;
      while (accumulator >= STEP) {
        stepFlight(first ? polled : { pitch: polled.pitch, roll: polled.roll, throttleDelta: 0, pressed: 0 }, STEP);
        first = false;
        accumulator -= STEP;
        if (state.screen !== 'flight') break;
      }
    } else {
      audio.update(state.plane, false);
    }
    stepJuice(state, elapsed);
  }
  draw();
  if (state.shotMode && !window.__shotReady) window.__shotReady = true;
}
requestAnimationFrame(frame);
