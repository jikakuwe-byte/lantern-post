// Everything the pilot reads: the sortie checklist, the phase panel
// with the storm-front map, decision banners, and the screens between
// sorties — title, briefing, settle-and-refit, and the logbook.

import { VIEW, PALETTE, SORTIES, AIRFRAMES } from './config.js';
import { roundRect, headingRibbon, gaugeStrip, dashGauges } from './cockpit.js';
import { sortieLabel, objectivesDone } from './missions.js';
import { frontEtaMinutes } from './weather.js';
import { airframe, careerGrade } from './career.js';
import { FEATS, earnedFeats, lifetimeFeatCount } from './feats.js';
import { drawPlaneChase } from './render.js';
import { drawPopups } from './juice.js';
import { continueLine } from './save.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = PALETTE.paper, weight = 700, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state) {
  headingRibbon(ctx, state.plane);
  drawChecklist(ctx, state);
  drawPhasePanel(ctx, state);
  drawBanner(ctx, state);
  drawPopups(ctx, state);
  drawCoachPrompt(ctx, state);
  if (state.camera === 'chase') gaugeStrip(ctx, state);
  else dashGauges(ctx, state);
}

// The coach's one line, low and centred where a new pilot looks,
// clear of the gauge strip. Only sortie one and first warnings.
function drawCoachPrompt(ctx, state) {
  const prompt = state.coach && state.coach.prompt;
  if (!prompt) return;
  ctx.save();
  ctx.font = '700 21px system-ui, sans-serif';
  const w = ctx.measureText(prompt).width + 44;
  ctx.fillStyle = 'rgba(10,24,36,0.88)';
  roundRect(ctx, VIEW.w / 2 - w / 2, 648, w, 42, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, prompt, VIEW.w / 2, 676, 21, PALETTE.paper, 700, 'center');
  ctx.restore();
}

function drawChecklist(ctx, state) {
  const { sortie, objectives, career } = state;
  const rows = objectives.length;
  panel(ctx, 22, 92, 308, 118 + rows * 30);
  text(ctx, `SORTIE ${career.sortieIndex + 1} OF 9`, 42, 128, 17, PALETTE.dim, 800);
  text(ctx, sortie.name, 42, 160, 27, PALETTE.paper, 800);
  text(ctx, `${sortie.from} → ${sortie.to}`, 42, 188, 19, PALETTE.teal, 700);
  objectives.forEach((o, i) => {
    const y = 224 + i * 30;
    const isNext = !o.done && !o.missed
      && objectives.slice(0, i).every((q) => q.done || q.missed);
    ctx.fillStyle = o.done ? PALETTE.green : o.missed ? PALETTE.red
      : isNext ? PALETTE.gold : 'rgba(185,205,214,0.5)';
    ctx.beginPath(); ctx.arc(52, y - 7, 9, 0, Math.PI * 2); ctx.fill();
    if (o.done) {
      ctx.strokeStyle = '#0d1b26'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(47, y - 7); ctx.lineTo(51, y - 3); ctx.lineTo(58, y - 12);
      ctx.stroke();
    }
    const label = o.kind === 'land' ? o.label
      : o.kind === 'ring' ? `gate ${i + 1} — through the lanterns`
      : o.kind === 'drop' ? `mail sack ${i + 1} — Space to drop`
      : o.kind === 'photo' ? `photograph ${o.label}`
      : o.kind === 'scoop' ? 'skim the lake, fill the tank'
      : 'rain it on the fire line';
    text(ctx, label, 72, y, 18, o.done ? PALETTE.dim : PALETTE.paper, isNext ? 800 : 600);
  });
}

function drawPhasePanel(ctx, state) {
  const { plane, sortie, objectives, career } = state;
  panel(ctx, 950, 92, 308, 252);
  const next = objectives.find((o) => !o.done && !o.missed);
  text(ctx, sortieLabel(sortie).toUpperCase(), 972, 128, 17, PALETTE.dim, 800);
  if (next) {
    const dist = Math.max(0, Math.round(next.z - plane.z));
    // Bearing to the objective, so the compass ribbon has a target:
    // route heading is 047°, lateral offset bends it either way.
    const bearing = ((47 + Math.round(Math.atan2(next.x - plane.x,
      Math.max(120, next.z - plane.z)) * 180 / Math.PI)) % 360 + 360) % 360;
    text(ctx, next.kind === 'land' ? `Strip at ${sortie.to}` : next.label, 972, 162, 25, PALETTE.paper, 800);
    text(ctx, `${dist} m ahead · BRG ${String(bearing).padStart(3, '0')}°`, 972, 192, 21, PALETTE.gold, 800);
  }
  const mins = Math.floor(plane.time / 60), secs = Math.floor(plane.time % 60);
  text(ctx, `TIME ${mins}:${String(secs).padStart(2, '0')}  ·  PAR ${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')}`,
    972, 226, 19, plane.time > sortie.par ? PALETTE.amber : PALETTE.paper, 700);
  const bingo = plane.fuel < state.stats.fuelCap * 0.22;
  text(ctx, bingo ? 'FUEL BINGO — LAND SOON' : `Combo ×${Math.max(1, state.combo)} · Cash ${career.cash}`,
    972, 256, 19, bingo ? PALETTE.red : PALETTE.teal, 800);
  drawFrontMap(ctx, state, 972, 276, 264, 48);
}

function drawFrontMap(ctx, state, x, y, w, h) {
  const { plane, sortie, fronts } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(16,42,58,0.9)';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.stroke();
  // Route line, home strip, destination strip.
  ctx.strokeStyle = 'rgba(244,233,212,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 14, y + h / 2); ctx.lineTo(x + w - 14, y + h / 2); ctx.stroke();
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(x + 10, y + h / 2 - 7, 8, 14);
  ctx.fillRect(x + w - 18, y + h / 2 - 7, 8, 14);
  // Fronts as storm bands on the route. Only one FRONT label:
  // two bands can sit close enough that their labels collide.
  let labelled = false;
  for (const f of fronts) {
    const fx = x + 14 + ((f.z - f.width) / sortie.length) * (w - 28);
    const fw = (f.width * 2 / sortie.length) * (w - 28);
    ctx.fillStyle = 'rgba(255,107,94,0.55)';
    ctx.fillRect(Math.max(x + 4, fx), y + 5, Math.min(fw, x + w - fx - 4), h - 10);
    if (!labelled) {
      // Keep the whole word inside the map, even when the band
      // runs off the right-hand edge of the route.
      text(ctx, 'FRONT', Math.min(Math.max(x + 8, fx + 4), x + w - 78), y + 20, 13, '#ffd9d4', 800);
      labelled = true;
    }
  }
  // Objective ticks on the route: green done, gold next, dim to come,
  // red missed — the whole sortie's shape at a glance.
  const nextObj = state.objectives.find((o) => !o.done && !o.missed);
  for (const o of state.objectives) {
    const ox = x + 14 + (o.z / sortie.length) * (w - 28);
    ctx.fillStyle = o.done ? PALETTE.green : o.missed ? PALETTE.red
      : o === nextObj ? PALETTE.gold : 'rgba(185,205,214,0.55)';
    ctx.beginPath(); ctx.arc(ox, y + h - 9, o === nextObj ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // The plane.
  const px = x + 14 + (plane.z / sortie.length) * (w - 28);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(px + 11, y + h / 2); ctx.lineTo(px - 8, y + h / 2 - 8); ctx.lineTo(px - 8, y + h / 2 + 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawBanner(ctx, state) {
  const plane = state.plane;
  let banner = null, color = PALETTE.gold;
  if (state.banner && state.time < state.bannerUntil) {
    banner = state.banner; color = state.bannerColor || PALETTE.gold;
  } else if (plane.stallWarn) {
    banner = 'STALL — NOSE DOWN, THROTTLE UP'; color = PALETTE.red;
  } else if (plane.inFront > 0.25) {
    banner = 'IN THE FRONT — HOLD HER STEADY'; color = '#ffd9d4';
  } else if (state.stats.radio || state.fronts.length > 0) {
    const eta = frontEtaMinutes(state.fronts, plane.z, plane.speed);
    if (eta !== null && eta > 0 && eta < 4) {
      banner = `FRONT ${Math.max(1, Math.round(eta))} MIN — PUSH OR DIVERT?`;
    }
  }
  if (!banner) return;
  ctx.save();
  ctx.font = '800 29px system-ui, sans-serif';
  const w = ctx.measureText(banner).width + 48;
  ctx.fillStyle = 'rgba(10,24,36,0.88)';
  roundRect(ctx, VIEW.w / 2 - w / 2, 122, w, 52, 14); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, banner, VIEW.w / 2, 158, 29, color, 800, 'center');
  ctx.restore();
}

// ---- Screens between sorties ----

export function drawTitle(ctx, state) {
  const { career } = state;
  text(ctx, 'LANTERN POST', VIEW.w / 2, 150, 92, PALETTE.paper, 900, 'center');
  text(ctx, 'Fly the night mail through the storm fronts — push now, or divert and pay.',
    VIEW.w / 2, 196, 26, PALETTE.gold, 700, 'center');
  text(ctx, '9 sorties · 3 airframes · 18 refits · 20 feats · graded landings · one career logbook',
    VIEW.w / 2, 234, 22, PALETTE.dim, 700, 'center');
  // The route map: nine legs across the archipelago.
  panel(ctx, 240, 272, 800, 150);
  SORTIES.forEach((s, i) => {
    const x = 310 + i * 82, y = 360 + Math.sin(i * 1.15) * 34;
    if (i > 0) {
      const px = 310 + (i - 1) * 82, py = 360 + Math.sin((i - 1) * 1.15) * 34;
      ctx.strokeStyle = i <= career.sortieIndex ? PALETTE.gold : 'rgba(185,205,214,0.4)';
      ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = i < career.sortieIndex ? PALETTE.green
      : i === career.sortieIndex ? PALETTE.gold : '#33505e';
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), x, y + 7, 19, '#0d1b26', 900, 'center');
    text(ctx, s.to, x, y + 42, 15, PALETTE.dim, 700, 'center');
  });
  text(ctx, 'THE ARCHIPELAGO RUN', VIEW.w / 2, 306, 17, PALETTE.dim, 800, 'center');
  panel(ctx, 340, 452, 600, 168);
  text(ctx, '↑ ↓  pitch (up climbs)      ← →  bank and turn', VIEW.w / 2, 496, 23, PALETTE.paper, 700, 'center');
  text(ctx, 'E / Q  throttle      SPACE  drop mail      C  camera', VIEW.w / 2, 534, 23, PALETTE.paper, 700, 'center');
  text(ctx, 'Hold the mouse to fly with a stick · wheel is throttle · P/H pause + settings · M mutes',
    VIEW.w / 2, 572, 19, PALETTE.dim, 600, 'center');
  const frame = airframe(career);
  text(ctx, `Your plane: the ${frame.name} — ${frame.blurb}`, VIEW.w / 2, 604, 19, PALETTE.teal, 700, 'center');
  const resumed = continueLine(state.savedCareer);
  if (resumed) {
    text(ctx, resumed, VIEW.w / 2, 640, 21, PALETTE.green, 800, 'center');
  }
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER TO READ THE BRIEFING', VIEW.w / 2, 686, 30, PALETTE.gold, 900, 'center');
  }
}

export function drawBriefing(ctx, state) {
  const { sortie, career } = state;
  panel(ctx, 250, 120, 780, 540);
  text(ctx, `SORTIE ${career.sortieIndex + 1} OF 9`, VIEW.w / 2, 176, 19, PALETTE.dim, 800, 'center');
  text(ctx, sortie.name, VIEW.w / 2, 224, 48, PALETTE.paper, 900, 'center');
  text(ctx, `${sortie.from} → ${sortie.to} · ${sortieLabel(sortie).toLowerCase()} · pays ${sortie.pay}`,
    VIEW.w / 2, 262, 23, PALETTE.teal, 700, 'center');
  text(ctx, sortie.brief, VIEW.w / 2, 302, 22, PALETTE.paper, 600, 'center');
  text(ctx, `Wind ${sortie.wind} m/s · ${sortie.fronts} storm front${sortie.fronts === 1 ? '' : 's'} on the route · par ${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')}`,
    VIEW.w / 2, 340, 21, PALETTE.dim, 700, 'center');
  const options = [
    ['1', 'PUSH NOW', 'Meet the front mid-route. Rough air, bonus pay.'],
    ['2', 'WAIT IT OUT', 'Let it blow past. Calm sky, −45 and the clock runs.'],
    ['3', 'DIVERT', 'Long way around the worst of it. −30 in strip fees.'],
  ];
  options.forEach(([key, name, blurb], i) => {
    const y = 392 + i * 82;
    const disabled = sortie.fronts === 0 && i > 0;
    ctx.fillStyle = disabled ? 'rgba(30,48,60,0.6)' : 'rgba(24,58,76,0.9)';
    roundRect(ctx, 330, y, 620, 66, 12); ctx.fill();
    ctx.strokeStyle = disabled ? '#33505e' : PALETTE.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, key, 372, y + 45, 34, disabled ? PALETTE.dim : PALETTE.gold, 900, 'center');
    text(ctx, name, 412, y + 30, 25, disabled ? PALETTE.dim : PALETTE.paper, 900);
    text(ctx, disabled ? 'No front to dodge tonight.' : blurb, 412, y + 56, 19, PALETTE.dim, 600);
  });
}

export function drawSettle(ctx, state) {
  const { settled, result, career, offers } = state;
  panel(ctx, 190, 86, 900, 628);
  const title = result.landed
    ? `${result.landed.grade.toUpperCase()} LANDING AT ${state.sortie.to.toUpperCase()}`
    : 'THE MAIL SWIMS TONIGHT';
  text(ctx, title, VIEW.w / 2, 146, 40, result.landed ? PALETTE.paper : PALETTE.red, 900, 'center');
  if (result.crashReason) {
    text(ctx, result.crashReason, VIEW.w / 2, 182, 21, PALETTE.dim, 600, 'center');
  }
  let y = 226;
  for (const line of settled.lines) {
    text(ctx, line.label, 300, y, 21, PALETTE.paper, 600);
    text(ctx, `${line.amount >= 0 ? '+' : '−'}${Math.abs(line.amount)}`, 980, y, 21,
      line.amount >= 0 ? PALETTE.green : PALETTE.red, 800, 'right');
    y += 32;
  }
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(300, y - 20); ctx.lineTo(980, y - 20); ctx.stroke();
  text(ctx, 'NET', 300, y + 14, 24, PALETTE.paper, 900);
  text(ctx, `${settled.net >= 0 ? '+' : '−'}${Math.abs(settled.net)}   ·   cash ${career.cash}   ·   reputation ${career.reputation.toFixed(1)}★`,
    980, y + 14, 24, settled.net >= 0 ? PALETTE.green : PALETTE.red, 900, 'right');
  y += 58;
  if (state.freshFeats && state.freshFeats.length > 0) {
    text(ctx, `FEAT EARNED — ${state.freshFeats.map((f) => f.name).join(' · ')}`,
      VIEW.w / 2, y, 21, PALETTE.gold, 900, 'center');
    y += 36;
  }
  if (career.sortieIndex >= SORTIES.length - 1) {
    text(ctx, 'PRESS ENTER FOR THE LOGBOOK', VIEW.w / 2, y + 30, 28, PALETTE.gold, 900, 'center');
    return;
  }
  text(ctx, 'THE MECHANIC OFFERS ONE REFIT — CHOOSE 1, 2 OR 3', VIEW.w / 2, y, 20, PALETTE.dim, 800, 'center');
  offers.forEach((offer, i) => {
    const x = 250 + i * 268;
    ctx.fillStyle = 'rgba(24,58,76,0.92)';
    roundRect(ctx, x, y + 18, 248, 128, 14); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(i + 1), x + 124, y + 62, 34, PALETTE.gold, 900, 'center');
    text(ctx, offer.name, x + 124, y + 98, 23, PALETTE.paper, 900, 'center');
    text(ctx, offer.blurb, x + 124, y + 128, 17, PALETTE.teal, 700, 'center');
  });
}

export function drawLogbook(ctx, state) {
  const { career } = state;
  panel(ctx, 150, 70, 980, 660);
  text(ctx, 'THE LOGBOOK', 210, 140, 44, PALETTE.paper, 900);
  text(ctx, 'Nine sorties over the archipelago, settled and signed.', 210, 178, 21, PALETTE.dim, 600);
  // The giant grade.
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 210px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(careerGrade(career), 950, 330);
  text(ctx, 'CAREER GRADE', 950, 372, 19, PALETTE.dim, 800, 'center');
  text(ctx, `Score ${career.score} · Cash ${career.cash} · ${career.reputation.toFixed(1)}★`,
    950, 408, 23, PALETTE.paper, 800, 'center');
  const frame = AIRFRAMES.find((a) => a.id === career.airframeId);
  text(ctx, `Flying the ${frame.name} · ${career.refitsOwned.length} refits fitted`,
    950, 442, 19, PALETTE.teal, 700, 'center');
  drawFeatGrid(ctx, career, 790, 470);
  // Sortie table.
  let y = 228;
  for (const entry of career.log) {
    text(ctx, entry.sortie, 210, y, 20, PALETTE.paper, 700);
    text(ctx, `${entry.done}/${entry.total} · ${entry.grade}`, 515, y, 20, PALETTE.dim, 600);
    text(ctx, `${entry.net >= 0 ? '+' : '−'}${Math.abs(entry.net)}`, 735, y, 20,
      entry.net >= 0 ? PALETTE.green : PALETTE.red, 800, 'right');
    y += 34;
  }
  drawRecorderGraph(ctx, state, 210, 560, 545, 110);
  text(ctx, 'FLIGHT RECORDER — ALTITUDE & SPEED, LAST SORTIE', 210, 548, 16, PALETTE.dim, 800);
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER TO FLY THE CAREER AGAIN', VIEW.w / 2, 716, 26, PALETTE.gold, 900, 'center');
  }
}

// The feat ledger: twenty names, gold for earned, dim for still owed,
// with the lifetime count beside this career's. Proof of depth that
// stays readable when the logbook is shrunk into a contact sheet.
function drawFeatGrid(ctx, career, x, y) {
  const earned = new Set(earnedFeats(career).map((f) => f.id));
  text(ctx, `${earned.size}/20 FEATS THIS CAREER · ${lifetimeFeatCount(career)}/20 LIFETIME`,
    x, y, 16, PALETTE.gold, 800);
  FEATS.forEach((feat, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const fx = x + col * 148, fy = y + 26 + row * 19;
    const got = earned.has(feat.id);
    ctx.fillStyle = got ? PALETTE.gold : 'rgba(185,205,214,0.35)';
    ctx.beginPath(); ctx.arc(fx + 5, fy - 5, 4.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, feat.name, fx + 16, fy, 14.5,
      got ? PALETTE.paper : 'rgba(185,205,214,0.55)', got ? 800 : 600);
  });
}

function drawRecorderGraph(ctx, state, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,26,38,0.9)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.stroke();
  const samples = state.plane.recorder;
  if (samples.length < 2) { ctx.restore(); return; }
  const line = (pick, color) => {
    const values = samples.map(pick);
    const lo = Math.min(...values), hi = Math.max(...values);
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
    samples.forEach((s, i) => {
      const px = x + 14 + (i / (samples.length - 1)) * (w - 28);
      const py = y + h - 14 - ((pick(s) - lo) / Math.max(1, hi - lo)) * (h - 34);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };
  line((s) => s.alt, PALETTE.teal);
  line((s) => s.spd, PALETTE.gold);
  text(ctx, '— ALTITUDE', x + 18, y + 24, 16, PALETTE.teal, 800);
  text(ctx, '— SPEED', x + 150, y + 24, 16, PALETTE.gold, 800);
  ctx.restore();
}

export function drawHangarPlane(ctx, state) {
  // Reuse the chase plane as the hangar centrepiece behind the cards.
  const saved = state.plane.bank;
  state.plane.bank = 0.12;
  drawPlaneChase(ctx, state);
  state.plane.bank = saved;
}
